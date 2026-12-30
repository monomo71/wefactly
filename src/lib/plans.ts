import "server-only";

import { and, asc, eq, gte, isNull, or } from "drizzle-orm";

import { db } from "@/db";
import { invoice, modulePrice, organization, plan, planGift, planSettings } from "@/db/schema";
import { today } from "@/lib/dates";
import type { InvoiceQuota } from "@/lib/invoice-quota";
import { addonModules } from "@/lib/modules";

export type Plan = typeof plan.$inferSelect;

export const FREE_PLAN = "free";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function listPlans() {
  return db.select().from(plan).orderBy(asc(plan.position), asc(plan.name));
}

export async function getPlanSettings() {
  const [row] = await db.select().from(planSettings);
  if (row) return row;
  const [created] = await db.insert(planSettings).values({ id: 1 }).onConflictDoNothing().returning();
  return created ?? (await db.select().from(planSettings))[0];
}

/** Elke module met zijn prijs, ook als die nog niet is ingesteld. */
export async function listModulePrices() {
  const rows = new Map((await db.select().from(modulePrice)).map((row) => [row.moduleKey, row]));
  return addonModules.map(({ key, name, description }) => ({ key, name, description, yearPrice: rows.get(key)?.yearPrice ?? 0, isForSale: rows.get(key)?.isForSale ?? false }));
}

/** Modules die bij het pakket zelf horen. */
export function includedModules({ kind, modules }: Pick<Plan, "kind" | "modules">): string[] {
  return kind === "all" ? addonModules.map((item) => item.key) : kind === "custom" ? modules : [];
}

/** Alle cadeaus, ook als ze zijn afgelopen. */
export async function listGifts() {
  return db
    .select({ organizationId: planGift.organizationId, organizationName: organization.name, planId: planGift.planId, until: planGift.until, note: planGift.note, givenByName: planGift.givenByName })
    .from(planGift)
    .innerJoin(organization, eq(organization.id, planGift.organizationId));
}

/** Het pakket dat nu voor een bedrijf geldt, met de einddatum als het een cadeau is. */
export async function getOrganizationPlan(organizationId: string, reader: typeof db | Transaction = db) {
  const [gift] = await reader
    .select({ plan, until: planGift.until })
    .from(planGift)
    .innerJoin(plan, eq(plan.id, planGift.planId))
    .where(and(eq(planGift.organizationId, organizationId), or(isNull(planGift.until), gte(planGift.until, today()))));
  if (gift) return { plan: gift.plan, isGift: true, until: gift.until };
  const [free] = await reader.select().from(plan).where(eq(plan.id, FREE_PLAN));
  return { plan: free, isGift: false, until: null };
}

/**
 * De stand van deze maand, of null als er geen limiet is. Alleen definitieve facturen tellen, op de dag van definitief maken.
 * Een creditfactuur telt niet mee, zodat een fout altijd is te herstellen.
 */
export async function getInvoiceQuota(organizationId: string, reader: typeof db | Transaction = db): Promise<InvoiceQuota | null> {
  const [settings] = await reader.select({ isEnabled: planSettings.isEnabled }).from(planSettings);
  if (!settings?.isEnabled) return null;
  const { plan: current } = await getOrganizationPlan(organizationId, reader);
  if (current.invoiceLimit === null) return null;
  const [year, month] = today().split("-").map(Number);
  const firstDay = (offset: number) => new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 10);
  const used = await reader.$count(
    invoice,
    and(eq(invoice.organizationId, organizationId), eq(invoice.status, "final"), isNull(invoice.creditsInvoiceId), gte(invoice.finalizedOn, firstDay(0))),
  );
  return { planName: current.name, limit: current.invoiceLimit, used, isReached: used >= current.invoiceLimit, resetsOn: firstDay(1) };
}

/** Zoals getInvoiceQuota, maar houdt andere aanvragen van dit bedrijf tegen tot de transactie klaar is. Zo komt niemand tegelijk over de limiet. */
export async function claimInvoiceQuota(tx: Transaction, organizationId: string) {
  await tx.select({ id: organization.id }).from(organization).where(eq(organization.id, organizationId)).for("no key update");
  return getInvoiceQuota(organizationId, tx);
}
