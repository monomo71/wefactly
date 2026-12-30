import type { Metadata } from "next";
import { and, asc, desc, eq, ne, or, sql } from "drizzle-orm";

import { db } from "@/db";
import { customer, invoice, invoiceLine, invoicePayment, onlinePayment } from "@/db/schema";
import { getDocumentOptions, toLineValues } from "@/lib/document-data";
import { today } from "@/lib/dates";
import { roundEuros } from "@/lib/invoice";
import { getMailAccount } from "@/lib/mail/account";
import { getMailedOn } from "@/lib/mail/log";
import { isRealPayment } from "@/lib/payments";
import { getInvoiceQuota } from "@/lib/plans";
import { getReminders, getReminderSettings } from "@/lib/reminder-store";
import { requireOrganization } from "@/lib/session";
import { getSettings } from "@/lib/settings";

import type { Payment } from "./invoice";
import { InvoicesView } from "./invoices-view";

export const metadata: Metadata = { title: "Facturen" };

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ bekijk?: string | string[]; herinner?: string | string[] }> }) {
  const { bekijk, herinner } = await searchParams;
  const { organization } = await requireOrganization();
  const [invoices, draftLines, options, settings, mailedOn, mailAccount, payments, reminders, reminderSettings, quota] = await Promise.all([
    db
      .select({ invoice, customerName: customer.name, customerKind: customer.kind })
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
    db
      .select({ payment: invoicePayment, isLocked: sql<boolean>`${onlinePayment.id} is not null and not ${onlinePayment.isTest}` })
      .from(invoicePayment)
      .leftJoin(onlinePayment, and(eq(onlinePayment.paymentId, invoicePayment.id), eq(onlinePayment.organizationId, invoicePayment.organizationId)))
      .where(and(eq(invoicePayment.organizationId, organization.id), isRealPayment, or(ne(invoicePayment.amount, "0"), ne(invoicePayment.costs, "0"))))
      .orderBy(desc(invoicePayment.createdAt)),
    getReminders(db, organization.id),
    getReminderSettings(organization.id),
    getInvoiceQuota(organization.id),
  ]);
  const linesByInvoice = Map.groupBy(draftLines, ({ line }) => line.invoiceId);

  const paymentsByInvoice = Map.groupBy(payments.map(({ payment, isLocked }) => ({ ...payment, isLocked: Boolean(isLocked) })), (payment) => payment.invoiceId);
  const remindersByInvoice = Map.groupBy(reminders, (reminder) => reminder.invoiceId);
  const costsOf = (items: { costs: string | number }[]) => items.reduce((total, item) => total + Number(item.costs), 0);

  return (
    <InvoicesView
      today={today()}
      invoices={invoices.map(({ invoice: item, customerName, customerKind }) => ({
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
        depositPercent: item.depositPercent,
        depositTermDays: item.depositTermDays,
        depositDueDate: item.depositDueDate,
        depositAmount: item.depositAmount === null ? null : Number(item.depositAmount),
        reference: item.reference,
        notes: item.notes,
        totalExcl: Number(item.totalExcl),
        totalIncl: Number(item.totalIncl),
        paidTotal: Number(item.paidTotal),
        payments: (paymentsByInvoice.get(item.id) ?? []).map(({ id, amount, costs, paidOn, method, createdByName, isLocked }) => ({
          id,
          amount: Number(amount),
          costs: Number(costs),
          paidOn,
          method: method as Payment["method"],
          isLocked,
          createdByName,
        })),
        reminders: remindersByInvoice.get(item.id) ?? [],
        openCosts: Math.max(0, roundEuros(costsOf(remindersByInvoice.get(item.id) ?? []) - costsOf(paymentsByInvoice.get(item.id) ?? []))),
        inCollection: (remindersByInvoice.get(item.id) ?? []).some((reminder) => reminder.step === "collection"),
        customerKind,
        settledOn: item.settledOn,
        settledBy: item.settledBy,
        mailedOn: mailedOn.get(item.id) ?? null,
        lines: (linesByInvoice.get(item.id) ?? []).map(({ line }) => toLineValues(line)),
      }))}
      options={options}
      quota={quota}
      canMail={mailAccount !== null}
      reminderSettings={reminderSettings}
      remindId={typeof herinner === "string" ? herinner : undefined}
      openId={typeof bekijk === "string" ? bekijk : undefined}
      defaults={{ vatRate: settings.defaultVatRate, paymentTermDays: settings.paymentTermDays }}
    />
  );
}
