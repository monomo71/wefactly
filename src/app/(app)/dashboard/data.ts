import "server-only";

import { cache } from "react";
import { and, between, desc, eq, isNull, sql } from "drizzle-orm";

import { db } from "@/db";
import { customer, dashboardPreference, invoice, invoiceLine, product, productUnit } from "@/db/schema";
import { type ConfigurableTile, planTrend, type Range, type RankingSettings, readLayout, resolvePeriod, tileSettings, type TrendSettings } from "@/lib/dashboard";
import { today } from "@/lib/dates";
import { getDue, toDueFields } from "@/lib/invoice";
import { toCents } from "@/lib/payments";
import { getReminders, getReminderSettings } from "@/lib/reminder-store";
import { getAdvice } from "@/lib/reminders";
import { requireOrganization } from "@/lib/session";

/** De cijfers achter de tegels. Met `cache` haalt elke tegel op wat hij nodig heeft, zonder dubbele zoekopdrachten. */

const getPreference = cache(async () => {
  const { organization, user } = await requireOrganization();
  const [row] = await db
    .select()
    .from(dashboardPreference)
    .where(and(eq(dashboardPreference.organizationId, organization.id), eq(dashboardPreference.userId, user.id)));
  return row ?? null;
});

export const getLayout = async () => readLayout((await getPreference())?.layout);

/** De bewaarde keuzes van een tegel. Kloppen ze niet meer, dan gelden de standaardkeuzes. */
export async function getTileSettings<Tile extends ConfigurableTile>(tile: Tile) {
  const { schema, fallback } = tileSettings[tile];
  const parsed = schema.safeParse((await getPreference())?.tiles[tile]);
  return (parsed.success ? parsed.data : fallback) as (typeof tileSettings)[Tile]["fallback"];
}

// Alleen definitieve facturen tellen mee. Creditfacturen zijn negatief en gaan er vanzelf af.
export const isFinal = (organizationId: string) => and(eq(invoice.organizationId, organizationId), eq(invoice.status, "final"));
const isWithin = (organizationId: string, { from, to }: Range) => and(isFinal(organizationId), between(invoice.invoiceDate, from, to));

/** Facturen die nog niet zijn voldaan, en welke daarvan te laat zijn. */
export const getUnsettled = cache(async () => {
  const { organization } = await requireOrganization();
  const date = today();
  const [unsettled, reminders, settings] = await Promise.all([
    db
      .select({ invoice, phone: customer.phone, mobile: customer.mobile })
      .from(invoice)
      .innerJoin(customer, and(eq(customer.id, invoice.customerId), eq(customer.organizationId, invoice.organizationId)))
      .where(and(isFinal(organization.id), isNull(invoice.settledOn))),
    getReminders(db, organization.id),
    getReminderSettings(organization.id),
  ]);
  const historyOf = Map.groupBy(reminders, (item) => item.invoiceId);
  const overdue = unsettled.flatMap(({ invoice: item, phone, mobile }) => {
    const due = getDue(toDueFields(item), date);
    return due ? [{ item, due, phone: phone || mobile, advice: getAdvice(due, historyOf.get(item.id) ?? [], settings, date) }] : [];
  });
  return { unsettled, overdue };
});

async function getRevenuePerDay(organizationId: string, range: Range) {
  const rows = await db
    .select({ day: invoice.invoiceDate, total: sql<string>`sum(${invoice.totalExcl})` })
    .from(invoice)
    .where(isWithin(organizationId, range))
    .groupBy(invoice.invoiceDate);
  const days = rows.map((row) => ({ day: row.day, cents: toCents(row.total) }));
  /** Omzet in euro binnen een deel van de periode. */
  return ({ from, to }: Range) => days.reduce((sum, item) => (item.day >= from && item.day <= to ? sum + item.cents : sum), 0) / 100;
}

export async function getTrend(settings: TrendSettings) {
  const { organization } = await requireOrganization();
  const plan = planTrend(settings, today());
  const [revenueIn, compareIn] = await Promise.all([getRevenuePerDay(organization.id, plan.range), plan.compareRange && getRevenuePerDay(organization.id, plan.compareRange)]);
  return { ...plan, revenueIn, compareIn };
}

const RANKING_SIZE = 5;

/** Producten met de meeste omzet of het hoogste aantal. Regels zonder product tellen niet mee. */
export async function getTopProducts(settings: RankingSettings) {
  const { organization } = await requireOrganization();
  const range = resolvePeriod(settings, today());
  const revenue = sql<string>`round(sum(${invoiceLine.quantity} * case when ${invoiceLine.priceBasis} = 'excl' then ${invoiceLine.priceExcl} else ${invoiceLine.priceIncl} * 100.0 / (100 + ${invoiceLine.vatRate}) end), 2)`;
  const quantity = sql<string>`sum(${invoiceLine.quantity})`;
  const amount = settings.measure === "quantity" ? quantity : revenue;
  const rows = await db
    .select({ id: product.id, name: product.name, unit: productUnit.name, revenue, quantity })
    .from(invoiceLine)
    .innerJoin(invoice, and(eq(invoice.id, invoiceLine.invoiceId), eq(invoice.organizationId, invoiceLine.organizationId)))
    .innerJoin(product, and(eq(product.id, invoiceLine.productId), eq(product.organizationId, invoiceLine.organizationId)))
    .leftJoin(productUnit, and(eq(productUnit.id, product.unitId), eq(productUnit.organizationId, product.organizationId)))
    .where(isWithin(organization.id, range))
    .groupBy(product.id, product.name, productUnit.name)
    .having(sql`${amount} > 0`)
    .orderBy(desc(amount), product.name)
    .limit(RANKING_SIZE);
  return { range, rows: rows.map((row) => ({ ...row, revenue: Number(row.revenue), quantity: Number(row.quantity) })) };
}

export async function getTopCustomers(settings: RankingSettings) {
  const { organization } = await requireOrganization();
  const range = resolvePeriod(settings, today());
  const revenue = sql<string>`sum(${invoice.totalExcl})`;
  const count = sql<number>`(count(*) filter (where ${invoice.creditsInvoiceId} is null))::int`;
  const amount = settings.measure === "quantity" ? count : revenue;
  const rows = await db
    .select({ id: customer.id, name: customer.name, revenue, count })
    .from(invoice)
    .innerJoin(customer, and(eq(customer.id, invoice.customerId), eq(customer.organizationId, invoice.organizationId)))
    .where(isWithin(organization.id, range))
    .groupBy(customer.id, customer.name)
    .having(sql`${amount} > 0`)
    .orderBy(desc(amount), customer.name)
    .limit(RANKING_SIZE);
  return { range, rows: rows.map((row) => ({ ...row, revenue: Number(row.revenue) })) };
}
