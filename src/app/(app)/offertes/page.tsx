import type { Metadata } from "next";
import { and, asc, desc, eq, isNotNull, isNull, ne, or } from "drizzle-orm";

import { db } from "@/db";
import { customer, invoice, quote, quoteLine } from "@/db/schema";
import { addDays, today } from "@/lib/dates";
import { getDocumentOptions, toLineValues } from "@/lib/document-data";
import { getMailAccount } from "@/lib/mail/account";
import { getMailedOn } from "@/lib/mail/log";
import { getInvoiceQuota } from "@/lib/plans";
import { requireOrganization } from "@/lib/session";
import { getSettings } from "@/lib/settings";

import { QuotesView } from "./quotes-view";

export const metadata: Metadata = { title: "Offertes" };

export default async function QuotesPage({ searchParams }: { searchParams: Promise<{ bekijk?: string | string[] }> }) {
  const { bekijk } = await searchParams;
  const { organization } = await requireOrganization();
  const [quotes, draftLines, invoices, options, settings, mailedOn, mailAccount, quota] = await Promise.all([
    db
      .select({ quote, customerName: customer.name })
      .from(quote)
      .innerJoin(customer, and(eq(customer.id, quote.customerId), eq(customer.organizationId, quote.organizationId)))
      .where(eq(quote.organizationId, organization.id))
      .orderBy(desc(quote.createdAt)),
    db
      .select({ line: quoteLine })
      .from(quoteLine)
      .innerJoin(quote, and(eq(quote.id, quoteLine.quoteId), eq(quote.organizationId, quoteLine.organizationId)))
      .where(and(eq(quoteLine.organizationId, organization.id), eq(quote.status, "draft")))
      .orderBy(asc(quoteLine.position)),
    db
      .select({ quoteId: invoice.quoteId })
      .from(invoice)
      .where(and(eq(invoice.organizationId, organization.id), isNotNull(invoice.quoteId), or(isNull(invoice.settledBy), ne(invoice.settledBy, "credit")))),
    getDocumentOptions(organization.id),
    getSettings(organization),
    getMailedOn(organization.id, "quote"),
    getMailAccount(organization.id),
    getInvoiceQuota(organization.id),
  ]);
  const linesByQuote = Map.groupBy(draftLines, ({ line }) => line.quoteId);
  const invoiced = new Set(invoices.map((item) => item.quoteId));
  const date = today();

  return (
    <QuotesView
      today={date}
      quotes={quotes.map(({ quote: item, customerName }) => ({
        id: item.id,
        number: item.number,
        status: item.status,
        hasInvoice: invoiced.has(item.id),
        customerId: item.customerId,
        customerName: item.parties?.customer.name ?? customerName,
        quoteDate: item.quoteDate,
        validUntil: item.validUntil,
        reference: item.reference,
        notes: item.notes,
        totalExcl: Number(item.totalExcl),
        totalIncl: Number(item.totalIncl),
        mailedOn: mailedOn.get(item.id) ?? null,
        lines: (linesByQuote.get(item.id) ?? []).map(({ line }) => toLineValues(line)),
      }))}
      options={options}
      quota={quota}
      canMail={mailAccount !== null}
      openId={typeof bekijk === "string" ? bekijk : undefined}
      defaults={{ vatRate: settings.defaultVatRate, validUntil: addDays(date, settings.quoteValidDays) }}
    />
  );
}
