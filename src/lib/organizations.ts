import "server-only";

import { and, asc, count, desc, eq, gte, isNull, lte, max, sql } from "drizzle-orm";

import { db } from "@/db";
import { customer, invoice, member, organization, organizationModule, organizationRestriction, organizationSettings, product, quote, user } from "@/db/schema";
import { defaultTrend, planTrend } from "@/lib/dashboard";
import { formatDate, today } from "@/lib/dates";
import { getOpenDeletion, listOrphans } from "@/lib/deletions";
import { getExportYears } from "@/lib/export/data";
import { listExports } from "@/lib/export/service";
import { listInactive } from "@/lib/inactivity";
import { terms } from "@/lib/plan-prices";
import { FREE_PLAN, includedModules, isInGrace, listGifts, listPlans, listSubscriptions } from "@/lib/plans";
import { listRestrictions } from "@/lib/restrictions";
import { listVisits } from "@/lib/visits";

/** Gegevens over de bedrijven die weFactly gebruiken, voor de beheerder. Bedragen en klanten van een bedrijf horen hier niet. */

/** Creditfacturen en concepten tellen niet mee. */
const countedInvoice = and(eq(invoice.status, "final"), isNull(invoice.creditsInvoiceId));
const total = { organizationId: member.organizationId, users: count(), lastActiveAt: max(member.lastActiveAt) };

type Subscription = Awaited<ReturnType<typeof listSubscriptions>>[number];

/** Een betaald pakket in één zin, of null als er geen is. */
export function describeSubscription(row: Subscription | undefined) {
  if (!row?.paidUntil) return null;
  const until = formatDate(row.paidUntil, "long");
  const term = row.renewTerm ? `${terms[row.renewTerm].label}, ` : "";
  if (isInGrace(row) && row.graceUntil) return `${term}niet betaald, houdt het pakket tot en met ${formatDate(row.graceUntil, "long")}${row.isTest ? " (test)" : ""}`;
  return `${term}${row.canceledAt ? `opgezegd, loopt tot en met ${until}` : `betaald tot en met ${until}`}${row.isTest ? " (test)" : ""}`;
}

export async function listOrganizations() {
  const { range } = planTrend(defaultTrend, today());
  const thisMonth = today().slice(0, 7);
  const [organizations, members, modules, restrictions, invoices, gifts, plans, subscriptions, inactive] = await Promise.all([
    db.select({ id: organization.id, name: organization.name, createdAt: organization.createdAt }).from(organization).orderBy(desc(organization.createdAt)),
    db.select(total).from(member).groupBy(member.organizationId),
    db.select({ organizationId: organizationModule.organizationId, key: organizationModule.moduleKey }).from(organizationModule),
    db.select({ organizationId: organizationRestriction.organizationId, kind: organizationRestriction.kind, reason: organizationRestriction.reason }).from(organizationRestriction).where(isNull(organizationRestriction.endedAt)),
    db
      .select({
        organizationId: invoice.organizationId,
        year: count(),
        month: sql<number>`count(*) filter (where to_char(${invoice.invoiceDate}, 'YYYY-MM') = ${thisMonth})::int`,
      })
      .from(invoice)
      .where(and(countedInvoice, gte(invoice.invoiceDate, range.from), lte(invoice.invoiceDate, sql`(date_trunc('month', ${today()}::date) + interval '1 month - 1 day')::date`)))
      .groupBy(invoice.organizationId),
    listGifts(),
    listPlans(),
    listSubscriptions(),
    listInactive(),
  ]);
  const memberOf = new Map(members.map((row) => [row.organizationId, row]));
  const restrictionOf = new Map(restrictions.map(({ organizationId, ...row }) => [organizationId, row]));
  const invoicesOf = new Map(invoices.map((row) => [row.organizationId, row]));
  const modulesOf = Map.groupBy(modules, (row) => row.organizationId);
  const giftOf = new Map(gifts.map(({ organizationId, planId, until, note }) => [organizationId, { planId, until, note, hasEnded: until !== null && until < today() }]));
  const paidOf = new Map(subscriptions.map((row) => [row.organizationId, row]));
  const inactiveOf = new Map(inactive.map(({ organizationId, ...row }) => [organizationId, row]));
  const planOf = (id: string) => {
    const gift = giftOf.get(id);
    return plans.find((item) => item.id === (gift && !gift.hasEnded ? gift.planId : (paidOf.get(id)?.planId ?? FREE_PLAN)));
  };
  return organizations.map((item) => ({
    ...item,
    gift: giftOf.get(item.id) ?? null,
    inactivity: inactiveOf.get(item.id) ?? null,
    paidPlan: describeSubscription(paidOf.get(item.id)),
    planName: planOf(item.id)?.name ?? "",
    planModules: includedModules(planOf(item.id) ?? { kind: "free", modules: [] }),
    users: memberOf.get(item.id)?.users ?? 0,
    lastActiveAt: memberOf.get(item.id)?.lastActiveAt ?? null,
    invoicesThisMonth: invoicesOf.get(item.id)?.month ?? 0,
    invoicesThisYear: invoicesOf.get(item.id)?.year ?? 0,
    restriction: restrictionOf.get(item.id) ?? null,
    modules: modulesOf.get(item.id)?.map((row) => row.key) ?? [],
  }));
}

export async function getOrganizationDetails(id: string) {
  const { points } = planTrend(defaultTrend, today());
  const month = sql<string>`to_char(${invoice.invoiceDate}, 'YYYY-MM')`;
  const [[contact], users, months, [customers], [products], [quotes], [invoices], restrictions, years, exports, deletion, orphans, visits] = await Promise.all([
    db
      .select({
        companyName: organizationSettings.companyName,
        email: organizationSettings.email,
        phone: organizationSettings.phone,
        mobile: organizationSettings.mobile,
        website: organizationSettings.website,
        city: organizationSettings.city,
        cocNumber: organizationSettings.cocNumber,
      })
      .from(organizationSettings)
      .where(eq(organizationSettings.organizationId, id)),
    db
      .select({ id: member.id, userId: user.id, name: user.name, email: user.email, role: member.role, lastActiveAt: member.lastActiveAt })
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .where(eq(member.organizationId, id))
      .orderBy(asc(member.createdAt)),
    db.select({ month, total: count() }).from(invoice).where(and(eq(invoice.organizationId, id), countedInvoice, gte(invoice.invoiceDate, points[0].range.from))).groupBy(month),
    db.select({ total: count() }).from(customer).where(eq(customer.organizationId, id)),
    db.select({ total: count() }).from(product).where(eq(product.organizationId, id)),
    db.select({ total: count() }).from(quote).where(eq(quote.organizationId, id)),
    db.select({ total: count() }).from(invoice).where(and(eq(invoice.organizationId, id), countedInvoice)),
    listRestrictions(id),
    getExportYears(id),
    listExports(id),
    getOpenDeletion(id),
    listOrphans(id),
    listVisits(id),
  ]);
  const totalOf = new Map(months.map((row) => [row.month, row.total]));
  return {
    contact: contact ?? null,
    users,
    visits,
    restrictions: restrictions.map(({ id, kind, reason, startedAt, startedByName, endedAt, endedByName }) => ({ id, kind, reason, startedAt, startedByName, endedAt, endedByName })),
    months: points.map((point) => ({ id: point.id, label: point.label, fullLabel: new Date(`${point.id}T00:00:00Z`).toLocaleDateString("nl-NL", { month: "long", year: "numeric", timeZone: "UTC" }), value: totalOf.get(point.id.slice(0, 7)) ?? 0 })),
    deletion: deletion && {
      deleteOnLabel: formatDate(deletion.deleteOn, "long"),
      isDue: deletion.deleteOn <= today(),
      announcedAt: deletion.announcedAt.getTime(),
      announcedByName: deletion.announcedByName,
      hasDownloaded: exports.some((row) => row.status === "done" && !row.byPlatform && row.createdAt > deletion.announcedAt.getTime()),
      orphans: orphans.length,
    },
    exportYears: years,
    exports: exports.filter((row) => row.byPlatform),
    totals: { customers: customers.total, products: products.total, quotes: quotes.total, invoices: invoices.total },
  };
}
export type OrganizationDetails = Awaited<ReturnType<typeof getOrganizationDetails>>;
