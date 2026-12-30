import "server-only";

import { and, desc, eq, ne } from "drizzle-orm";

import { db } from "@/db";
import { customer, customerContact, invoicePayment } from "@/db/schema";
import { addDays, formatDate, today } from "@/lib/dates";
import { pdfFilename, spacedIban } from "@/lib/document-pdf";
import { getDue, type InvoiceParties, openAmount, openDeposit, toDueFields } from "@/lib/invoice";
import { getInvoiceDocument } from "@/lib/invoice-data";
import { renderInvoicePdf } from "@/lib/invoice-pdf";
import { getMailAccount } from "@/lib/mail/account";
import { type DocumentKind, logMail } from "@/lib/mail/log";
import { MailError } from "@/lib/mail/mail-error";
import { sendMail } from "@/lib/mail/send";
import { composeMail } from "@/lib/mail/template-store";
import type { PlaceholderValues, TemplateKind } from "@/lib/mail/templates";
import { isRealPayment } from "@/lib/payments";
import { formatEuro } from "@/lib/price";
import { getQuoteDocument } from "@/lib/quote-data";
import { renderQuotePdf } from "@/lib/quote-pdf";
import { checkCosts, claimReminder, finishReminder, getOpenCosts, getReminderState } from "@/lib/reminder-store";
import { legalCollectionCosts, payWithinDays, type ReminderSettings, type ReminderStep } from "@/lib/reminders";

/** Offertes en facturen mailen, voor de knoppen in de app en voor de automaat. */

type Organization = { id: string; name: string };
/** Waarom de mail gaat. Zonder doel is het de gewone mail bij het document. */
export type MailPurpose = { type: "thanks" } | { type: "quoteReminder" } | { type: "reminder"; step: ReminderStep; costs: number };

const commonValues = ({ company, customer: buyer }: InvoiceParties, number: string, date: string, total: string, reference: string): PlaceholderValues => ({
  naam: buyer.contactName || buyer.name,
  klant: buyer.name,
  bedrijf: company.name,
  nummer: number,
  bedrag: formatEuro(Number(total)),
  datum: formatDate(date, "long"),
  referentie: reference,
});

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** De onderdelen van de mail, of een melding als dit document niet verstuurd kan worden. */
export async function loadDocument(organization: Organization, kind: DocumentKind, id: string, purpose?: MailPurpose) {
  const fail = (message: string) => ({ ok: false as const, message });
  if (kind === "quote") {
    const data = await getQuoteDocument(organization, id);
    if (!data) return fail("Deze offerte bestaat niet meer.");
    const { quote, parties } = data;
    if (quote.status === "declined") return fail("Deze offerte is afgewezen. Zet hem eerst terug naar verzonden.");
    const isReminder = purpose?.type === "quoteReminder";
    if (isReminder && (quote.status !== "sent" || quote.validUntil < today())) return fail("Een herinnering kan alleen bij een verzonden offerte die nog geldig is.");
    return {
      ok: true as const,
      number: quote.number,
      name: `Offerte ${quote.number}`,
      customerId: quote.customerId,
      isDraft: quote.status === "draft",
      template: (isReminder ? "quoteReminder" : "quote") as TemplateKind,
      values: { ...commonValues(parties, quote.number, quote.quoteDate, quote.totalIncl, quote.reference), "geldig tot": formatDate(quote.validUntil, "long") } as PlaceholderValues,
      render: () => renderQuotePdf(data),
    };
  }

  const data = await getInvoiceDocument(organization, id);
  if (!data) return fail("Deze factuur bestaat niet meer.");
  const { invoice, parties } = data;
  if (!invoice.number) return fail("Maak de factuur eerst definitief.");
  const { number } = invoice;
  const fields = toDueFields(invoice);
  const isCredit = invoice.creditsInvoiceId !== null;
  const open = openAmount(fields);
  const iban = spacedIban(parties.company.iban);
  const accountHolder = parties.company.accountHolder || parties.company.name;
  const account = `naar ${iban} ten name van ${accountHolder}, onder vermelding van ${number}`;
  const dueDate = formatDate(invoice.dueDate, "long");

  let request = "";
  if (!isCredit && open > 0) {
    const deposit = openDeposit(fields);
    if (deposit > 0 && fields.depositDueDate) {
      const share = deposit === fields.depositAmount ? ` (${invoice.depositPercent}%)` : "";
      request = `Wilt u ${formatEuro(deposit)}${share} vooraf overmaken, uiterlijk ${formatDate(fields.depositDueDate, "long")}, en de resterende ${formatEuro(Math.round((open - deposit) * 100) / 100)} uiterlijk ${dueDate}? U kunt beide bedragen overmaken ${account}.`;
    } else {
      request = `Wilt u ${fields.paidTotal === 0 ? "het bedrag" : `het openstaande bedrag van ${formatEuro(open)}`} uiterlijk ${dueDate} overmaken ${account}?`;
    }
  }
  const [lastPayment] = await db
    .select({ amount: invoicePayment.amount, paidOn: invoicePayment.paidOn })
    .from(invoicePayment)
    .where(and(eq(invoicePayment.organizationId, organization.id), eq(invoicePayment.invoiceId, id), isRealPayment, ne(invoicePayment.amount, "0")))
    .orderBy(desc(invoicePayment.createdAt))
    .limit(1);

  let template: TemplateKind = isCredit ? "credit" : invoice.settledBy === "payment" ? "paid" : purpose?.type === "thanks" && lastPayment ? "partlyPaid" : "invoice";
  let values: PlaceholderValues = {
    ...commonValues(parties, number, invoice.invoiceDate, invoice.totalIncl, invoice.reference),
    vervaldatum: dueDate,
    iban,
    rekeninghouder: accountHolder,
    betaalverzoek: request,
    openstaand: formatEuro(Math.max(0, open)),
    ontvangen: lastPayment ? formatEuro(Number(lastPayment.amount)) : "",
    betaaldatum: invoice.settledOn ? formatDate(invoice.settledOn, "long") : lastPayment ? formatDate(lastPayment.paidOn, "long") : "",
  };

  if (purpose?.type === "reminder") {
    const { step, costs } = purpose;
    const state = await getReminderState(db, organization.id, id);
    const due = getDue(fields, today());
    if (!state || !due) return fail("Van deze factuur is op dit moment niets te laat.");
    const problem = checkCosts(state.kind, step, due, state.history, costs);
    if (problem) return fail(problem);
    const allCosts = (await getOpenCosts(db, organization.id, id)) + costs;
    const total = formatEuro(due.amount + allCosts);
    const legal = formatEuro(legalCollectionCosts(due.amount));
    const kindOfCosts = step === "collection" ? "Voor de incasso" : step.startsWith("notice") ? "Voor deze aanmaning" : "Voor deze herinnering";
    template = step;
    values = {
      ...values,
      vervaldatum: formatDate(due.dueDate, "long"),
      openstaand: formatEuro(due.amount),
      "te betalen": total,
      "dagen te laat": String(daysBetween(due.dueDate, today())),
      kostenregel:
        costs > 0
          ? `${kindOfCosts} brengen we ${formatEuro(costs)} in rekening. Het totaal komt daarmee op ${total}.`
          : allCosts > 0
            ? `Met de eerder berekende kosten van ${formatEuro(allCosts)} komt het totaal op ${total}.`
            : "",
      betaalverzoek: `Wilt u ${total} uiterlijk ${formatDate(addDays(today(), payWithinDays[step] + (step === "notice2" ? 1 : 0)), "long")} overmaken ${account}?`,
      gevolgen:
        state.kind === "consumer"
          ? `Betaalt u niet binnen 14 dagen, gerekend vanaf de dag na ontvangst van deze e-mail, dan brengen we ${legal} aan wettelijke incassokosten in rekening.`
          : `Betaalt u niet binnen 14 dagen, dan kunnen we de factuur uit handen geven. De incassokosten, ${legal} volgens de wettelijke staffel, komen dan voor uw rekening.`,
    };
  }
  return {
    ok: true as const,
    number,
    name: `${isCredit ? "Creditfactuur" : "Factuur"} ${number}`,
    customerId: invoice.customerId,
    isDraft: false,
    template,
    values,
    render: () => renderInvoicePdf(data),
  };
}
export type LoadedDocument = Extract<Awaited<ReturnType<typeof loadDocument>>, { ok: true }>;

/** Het adres waar dit document heen hoort: facturen naar de boekhouding als die is ingevuld. */
export async function getRecipient(organizationId: string, kind: DocumentKind, customerId: string) {
  const [[buyer], [contact]] = await Promise.all([
    db.select({ email: customer.email, invoiceEmail: customer.invoiceEmail }).from(customer).where(and(eq(customer.id, customerId), eq(customer.organizationId, organizationId))),
    db
      .select({ email: customerContact.email })
      .from(customerContact)
      .where(and(eq(customerContact.customerId, customerId), eq(customerContact.organizationId, organizationId), eq(customerContact.isPrimary, true))),
  ]);
  return (kind === "invoice" && buyer?.invoiceEmail) || buyer?.email || contact?.email || "";
}

export const composeDocument = (organizationId: string, document: LoadedDocument) => composeMail(organizationId, document.template, document.values);

type Delivery = {
  organization: Organization;
  kind: DocumentKind;
  id: string;
  document: LoadedDocument;
  purpose?: MailPurpose;
  to: string[];
  subject: string;
  message: string;
  sender: { id: string | null; name: string };
  /** Adres voor de knop Nu betalen en de QR-code. */
  payLink?: string | null;
  /** Gevuld als de automaat verstuurt. */
  automatic?: ReminderSettings;
};
export type DeliveryResult = { ok: true; rejected: string[] } | { ok: false; message: string };

/** Verstuurt de mail met de pdf en legt het vast in het logboek, ook als het mislukt. */
export async function deliverDocument({ organization, kind, id, document, purpose, to, subject, message, sender, payLink, automatic }: Delivery): Promise<DeliveryResult> {
  let claimId: string | null = null;
  if (purpose?.type === "reminder") {
    const claim = await claimReminder({ organizationId: organization.id, invoiceId: id, step: purpose.step, costs: purpose.costs, channel: "mail", createdByName: sender.name, automatic });
    if (!claim.ok) return claim;
    claimId = claim.id;
  }
  const entry = {
    organizationId: organization.id,
    kind,
    template: document.template,
    [kind === "quote" ? "quoteId" : "invoiceId"]: id,
    documentNumber: document.number,
    subject,
    body: payLink ? `${message}\n\nDirect online betalen: ${payLink}` : message,
    sentBy: sender.id,
    sentByName: sender.name,
  };
  let isSent = false;
  try {
    const attachment = { filename: pdfFilename(document.number), content: await document.render() };
    const { from, rejected, messageId, response } = await sendMail(organization.id, { to, subject, text: message, payment: payLink ? { url: payLink } : undefined, attachments: [attachment] });
    isSent = true;
    if (claimId) await finishReminder(claimId, true);
    const recipients = to.filter((address) => !rejected.includes(address)).join(", ");
    await logMail({ ...entry, fromAddress: from, recipients, rejected: rejected.join(", "), messageId, serverResponse: response }, attachment);
    return { ok: true, rejected };
  } catch (error) {
    if (claimId && !isSent) await finishReminder(claimId, false);
    if (!(error instanceof MailError)) throw error;
    const account = await getMailAccount(organization.id);
    await logMail({ ...entry, status: "failed", fromAddress: account?.fromEmail ?? "", recipients: to.join(", "), error: error.message });
    return { ok: false, message: error.message };
  }
}
