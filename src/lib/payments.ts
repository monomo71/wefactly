import "server-only";

import { and, asc, eq, inArray, or } from "drizzle-orm";

import type { db } from "@/db";
import { invoice, invoicePayment } from "@/db/schema";

/** Alles wat een factuur betaald maakt loopt via dit bestand, zodat de regels en het totaal op de factuur altijd kloppen. */

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export const toCents = (value: string | number) => Math.round(Number(value) * 100);
export const toEuros = (cents: number) => (cents / 100).toFixed(2);

/** Vergrendelt de factuur met alle creditfacturen erop, altijd in dezelfde volgorde. */
async function lockFamily(tx: Transaction, organizationId: string, invoiceId: string) {
  const [found] = await tx
    .select({ id: invoice.id, creditsInvoiceId: invoice.creditsInvoiceId })
    .from(invoice)
    .where(and(eq(invoice.organizationId, organizationId), eq(invoice.id, invoiceId)));
  if (!found) return null;
  const rootId = found.creditsInvoiceId ?? found.id;
  const [root] = await tx.select().from(invoice).where(and(eq(invoice.organizationId, organizationId), eq(invoice.id, rootId))).for("update");
  const credits = await tx
    .select()
    .from(invoice)
    .where(and(eq(invoice.organizationId, organizationId), eq(invoice.creditsInvoiceId, rootId), eq(invoice.status, "final")))
    .orderBy(asc(invoice.createdAt), asc(invoice.id))
    .for("update");
  return { root, credits };
}

/**
 * Verrekent creditfacturen opnieuw met de factuur en werkt bij wat er betaald is.
 * Echte betalingen gaan voor; wat daarna openstaat wordt weggestreept tegen de creditfacturen.
 */
export async function updateSettlement(tx: Transaction, organizationId: string, invoiceId: string) {
  const family = await lockFamily(tx, organizationId, invoiceId);
  if (!family) return;
  const { root, credits } = family;
  const members = [root, ...credits];
  const ofMembers = and(eq(invoicePayment.organizationId, organizationId), inArray(invoicePayment.invoiceId, members.map((item) => item.id)));
  await tx.delete(invoicePayment).where(and(ofMembers, eq(invoicePayment.method, "credit")));
  const payments = await tx.select().from(invoicePayment).where(ofMembers);
  const paidOf = (id: string) => payments.filter((item) => item.invoiceId === id).reduce((sum, item) => sum + toCents(item.amount), 0);

  const offsets: (typeof invoicePayment.$inferInsert)[] = [];
  let open = toCents(root.totalIncl) - paidOf(root.id);
  for (const credit of credits) {
    const available = paidOf(credit.id) - toCents(credit.totalIncl);
    const amount = Math.min(open, available);
    if (amount <= 0) continue;
    open -= amount;
    const row = { organizationId, paidOn: credit.invoiceDate, method: "credit" as const };
    offsets.push({ ...row, invoiceId: root.id, amount: toEuros(amount) }, { ...row, invoiceId: credit.id, amount: toEuros(-amount) });
  }
  if (offsets.length > 0) await tx.insert(invoicePayment).values(offsets);

  const isFullyCredited = credits.length > 0 && credits.reduce((sum, item) => sum + toCents(item.totalIncl), toCents(root.totalIncl)) === 0;
  for (const item of members) {
    if (item.status !== "final") continue;
    const own = [...payments, ...offsets].filter((payment) => payment.invoiceId === item.id);
    const paid = own.reduce((sum, payment) => sum + toCents(payment.amount), 0);
    const isSettled = paid === toCents(item.totalIncl);
    const isCredit = item === root ? isFullyCredited : own.every((payment) => payment.method === "credit");
    await tx
      .update(invoice)
      .set({
        paidTotal: toEuros(paid),
        settledOn: isSettled ? own.reduce((last, payment) => (payment.paidOn > last ? payment.paidOn : last), item.invoiceDate) : null,
        settledBy: isSettled ? (isCredit && own.length > 0 ? "credit" : "payment") : null,
      })
      .where(and(eq(invoice.organizationId, organizationId), eq(invoice.id, item.id)));
  }
}

/** Betalingen van een factuur, de nieuwste eerst. */
export const isRealPayment = or(
  eq(invoicePayment.method, "bank"),
  eq(invoicePayment.method, "card"),
  eq(invoicePayment.method, "cash"),
  eq(invoicePayment.method, "other"),
  eq(invoicePayment.method, "online"),
);
