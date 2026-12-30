import "server-only";

import { and, asc, eq, exists, gte, isNotNull, isNull, or } from "drizzle-orm";

import { db } from "@/db";
import { billingSettings, invoice, modulePrice, organization, plan, planGift, planSettings, subscription, subscriptionPayment } from "@/db/schema";
import { addDays, today } from "@/lib/dates";
import type { InvoiceQuota } from "@/lib/invoice-quota";
import { addonModules } from "@/lib/modules";

export type Plan = typeof plan.$inferSelect;

export const FREE_PLAN = "free";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Reader = typeof db | Transaction;

/** Een betaling is mislukt en de dagen om alsnog te betalen lopen nog. */
export const isInGrace = (row: Pick<typeof subscription.$inferSelect, "renewalFailedAt" | "canceledAt" | "graceUntil">) => row.renewalFailedAt !== null && row.canceledAt === null && row.graceUntil !== null && row.graceUntil >= today();

/** Zoveel dagen blijft een pakket staan terwijl de verlenging nog moet beginnen, bijvoorbeeld bij een storing. */
export const GRACE_DAYS = 3;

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

const isCurrentGift = () => or(isNull(planGift.until), gte(planGift.until, today()));

/** Betaald, de verlenging is onderweg, of er is na een mislukte betaling nog tijd om te betalen. Een automatische afschrijving duurt een paar dagen. */
const isCurrentSubscription = () =>
  and(
    isNotNull(subscription.planId),
    or(
      gte(subscription.paidUntil, today()),
      and(gte(subscription.paidUntil, addDays(today(), -GRACE_DAYS)), isNull(subscription.canceledAt), isNull(subscription.renewalFailedAt)),
      and(isNotNull(subscription.renewalFailedAt), isNull(subscription.canceledAt), gte(subscription.graceUntil, today())),
      exists(
        db
          .select({ id: subscriptionPayment.id })
          .from(subscriptionPayment)
          .where(and(eq(subscriptionPayment.organizationId, subscription.organizationId), eq(subscriptionPayment.kind, "recurring"), eq(subscriptionPayment.status, "open"))),
      ),
    ),
  );

export const isRunning = async (reader: Reader, organizationId: string) => (await reader.$count(subscription, and(eq(subscription.organizationId, organizationId), isCurrentSubscription()))) > 0;
export const hasGift = async (organizationId: string) => (await db.$count(planGift, and(eq(planGift.organizationId, organizationId), isCurrentGift()))) > 0;

/** Alle betaalde pakketten die nu lopen. */
export async function listSubscriptions() {
  return db
    .select({
      organizationId: subscription.organizationId,
      organizationName: organization.name,
      planId: subscription.planId,
      paidUntil: subscription.paidUntil,
      renewTerm: subscription.renewTerm,
      renewAmount: subscription.renewAmount,
      canceledAt: subscription.canceledAt,
      renewalFailedAt: subscription.renewalFailedAt,
      graceUntil: subscription.graceUntil,
      isTest: subscription.isTest,
    })
    .from(subscription)
    .innerJoin(organization, eq(organization.id, subscription.organizationId))
    .where(isCurrentSubscription())
    .orderBy(asc(subscription.paidUntil));
}

/** Het pakket dat nu voor een bedrijf geldt, met de einddatum als het een cadeau is. Een cadeau gaat voor een betaald pakket. */
export async function getOrganizationPlan(organizationId: string, reader: Reader = db) {
  const [gift] = await reader
    .select({ plan, until: planGift.until })
    .from(planGift)
    .innerJoin(plan, eq(plan.id, planGift.planId))
    .where(and(eq(planGift.organizationId, organizationId), isCurrentGift()));
  if (gift) return { plan: gift.plan, isGift: true, until: gift.until };
  const [paid] = await reader
    .select({ plan })
    .from(subscription)
    .innerJoin(plan, eq(plan.id, subscription.planId))
    .where(and(eq(subscription.organizationId, organizationId), isCurrentSubscription()));
  if (paid) return { plan: paid.plan, isGift: false, until: null };
  const [free] = await reader.select().from(plan).where(eq(plan.id, FREE_PLAN));
  return { plan: free, isGift: false, until: null };
}

/**
 * De stand van deze maand, of null als er geen limiet is. Alleen definitieve facturen tellen, op de dag van definitief maken.
 * Een creditfactuur telt niet mee, zodat een fout altijd is te herstellen.
 */
export async function getInvoiceQuota(organizationId: string, reader: Reader = db): Promise<InvoiceQuota | null> {
  const [settings] = await reader.select({ isEnabled: planSettings.isEnabled }).from(planSettings);
  if (!settings?.isEnabled) return null;
  // Het bedrijf van weFactly zelf maakt een factuur voor elk verkocht pakket en heeft dus nooit een limiet.
  if ((await reader.$count(billingSettings, eq(billingSettings.sellerId, organizationId))) > 0) return null;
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
