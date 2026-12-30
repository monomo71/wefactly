import type { Metadata } from "next";
import { and, asc, desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { customer, invoice, invoiceLine } from "@/db/schema";
import { getDocumentOptions, toLineValues } from "@/lib/document-data";
import { today } from "@/lib/dates";
import { getMailAccount } from "@/lib/mail/account";
import { getMailedOn } from "@/lib/mail/log";
import { requireOrganization } from "@/lib/session";
import { getSettings } from "@/lib/settings";

import { InvoicesView } from "./invoices-view";

export const metadata: Metadata = { title: "Facturen" };

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ bekijk?: string | string[] }> }) {
  const { bekijk } = await searchParams;
  const { organization } = await requireOrganization();
  const [invoices, draftLines, options, settings, mailedOn, mailAccount] = await Promise.all([
    db
      .select({ invoice, customerName: customer.name })
      .from(invoice)
      .innerJoin(customer, and(eq(customer.id, invoice.customerId), eq(customer.organizationId, invoice.organizationId)))
      .where(eq(invoice.organizationId, organization.id))
      .orderBy(desc(invoice.createdAt)),
    db
      .select({ line: invoiceLine })
      .from(invoiceLine)
      .innerJoin(invoice, and(eq(invoice.id, invoiceLine.invoiceId), eq(invoice.organizationId, invoiceLine.organizationId)))
      .where(and(eq(invoiceLine.organizationId, organization.id), eq(invoice.status, "draft")))
      .orderBy(asc(invoiceLine.position)),
    getDocumentOptions(organization.id),
    getSettings(organization),
    getMailedOn(organization.id, "invoice"),
    getMailAccount(organization.id),
  ]);
  const linesByInvoice = Map.groupBy(draftLines, ({ line }) => line.invoiceId);

  return (
    <InvoicesView
      today={today()}
      invoices={invoices.map(({ invoice: item, customerName }) => ({
        id: item.id,
        status: item.status,
        number: item.number,
        customerId: item.customerId,
        // Een definitieve factuur houdt de naam van toen.
        customerName: item.parties?.customer.name ?? customerName,
        creditsInvoiceId: item.creditsInvoiceId,
        invoiceDate: item.invoiceDate,
        deliveryDate: item.deliveryDate,
        paymentTermDays: item.paymentTermDays,
        dueDate: item.dueDate,
        reference: item.reference,
        notes: item.notes,
        totalExcl: Number(item.totalExcl),
        totalIncl: Number(item.totalIncl),
        settledOn: item.settledOn,
        settledBy: item.settledBy,
        mailedOn: mailedOn.get(item.id) ?? null,
        lines: (linesByInvoice.get(item.id) ?? []).map(({ line }) => toLineValues(line)),
      }))}
      options={options}
      canMail={mailAccount !== null}
      openId={typeof bekijk === "string" ? bekijk : undefined}
      defaults={{ vatRate: settings.defaultVatRate, paymentTermDays: settings.paymentTermDays }}
    />
  );
}
