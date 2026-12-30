import "server-only";

import { and, asc, eq, ne } from "drizzle-orm";

import { db } from "@/db";
import { invoice, invoiceLine, invoicePayment, quote } from "@/db/schema";
import { getCurrentParties } from "@/lib/document-data";

/** Alles wat op de pdf komt, of null als de factuur niet bij deze organisatie hoort. */
export async function getInvoiceDocument(organization: { id: string; name: string }, invoiceId: string) {
  const [found] = await db
    .select()
    .from(invoice)
    .where(and(eq(invoice.id, invoiceId), eq(invoice.organizationId, organization.id)));
  if (!found) return null;

  const ofOrganization = eq(invoiceLine.organizationId, organization.id);
  const [lines, parties, credited, quoted, payments] = await Promise.all([
    db.select().from(invoiceLine).where(and(eq(invoiceLine.invoiceId, found.id), ofOrganization)).orderBy(asc(invoiceLine.position)),
    found.parties ?? getCurrentParties(db, organization, found.customerId),
    found.creditsInvoiceId
      ? db
          .select({ number: invoice.number })
          .from(invoice)
          .where(and(eq(invoice.id, found.creditsInvoiceId), eq(invoice.organizationId, organization.id)))
      : [],
    found.quoteId
      ? db
          .select({ number: quote.number })
          .from(quote)
          .where(and(eq(quote.id, found.quoteId), eq(quote.organizationId, organization.id)))
      : [],
    db
      .select({ amount: invoicePayment.amount, paidOn: invoicePayment.paidOn, method: invoicePayment.method })
      .from(invoicePayment)
      .where(and(eq(invoicePayment.invoiceId, found.id), eq(invoicePayment.organizationId, organization.id), ne(invoicePayment.amount, "0")))
      .orderBy(asc(invoicePayment.paidOn), asc(invoicePayment.createdAt)),
  ]);
  return { invoice: found, lines, parties, payments, creditedNumber: credited[0]?.number ?? null, quoteNumber: quoted[0]?.number ?? null };
}

export type InvoiceDocumentData = NonNullable<Awaited<ReturnType<typeof getInvoiceDocument>>>;
