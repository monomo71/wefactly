"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { customer, customerContact } from "@/db/schema";
import { formatDate } from "@/lib/dates";
import { pdfFilename, spacedIban } from "@/lib/document-pdf";
import { type FieldErrors, fieldErrors } from "@/lib/form-result";
import type { InvoiceParties } from "@/lib/invoice";
import { getInvoiceDocument } from "@/lib/invoice-data";
import { renderInvoicePdf } from "@/lib/invoice-pdf";
import { getMailAccount } from "@/lib/mail/account";
import { type DocumentKind, getDocumentMails, logMail } from "@/lib/mail/log";
import { MailError } from "@/lib/mail/mail-error";
import { sendMail } from "@/lib/mail/send";
import { composeMail } from "@/lib/mail/template-store";
import type { PlaceholderValues, TemplateKind } from "@/lib/mail/templates";
import { formatEuro } from "@/lib/price";
import { getQuoteDocument } from "@/lib/quote-data";
import { renderQuotePdf } from "@/lib/quote-pdf";
import { requireOrganization } from "@/lib/session";

import { setQuoteStatus } from "../offertes/actions";

export type MailDraft = {
  title: string;
  from: string;
  to: string;
  subject: string;
  message: string;
  attachment: string;
  earlier: { id: string; recipients: string; sentOn: string }[];
};
export type MailDraftResult = { ok: true; draft: MailDraft } | { ok: false; message: string };
/** `rejected` zijn adressen die de mailserver weigerde terwijl de rest wel is verstuurd. */
export type SendResult = { ok: true; rejected: string[] } | { ok: false; message?: string; errors?: FieldErrors };

const target = z.object({ kind: z.enum(["quote", "invoice"]), id: z.uuid() });
const paths = { quote: "/offertes", invoice: "/facturen" };
type Organization = { id: string; name: string };

const commonValues = ({ company, customer: buyer }: InvoiceParties, number: string, date: string, total: string, reference: string): PlaceholderValues => ({
  naam: buyer.contactName || buyer.name,
  klant: buyer.name,
  bedrijf: company.name,
  nummer: number,
  bedrag: formatEuro(Number(total)),
  datum: formatDate(date, "long"),
  referentie: reference,
});

/** De onderdelen van de mail, of een melding als dit document niet verstuurd kan worden. */
async function loadDocument(organization: Organization, kind: DocumentKind, id: string) {
  if (kind === "quote") {
    const data = await getQuoteDocument(organization, id);
    if (!data) return { ok: false as const, message: "Deze offerte bestaat niet meer." };
    const { quote, parties } = data;
    if (quote.status === "declined") return { ok: false as const, message: "Deze offerte is afgewezen. Zet hem eerst terug naar verzonden." };
    return {
      ok: true as const,
      number: quote.number,
      name: `Offerte ${quote.number}`,
      customerId: quote.customerId,
      isDraft: quote.status === "draft",
      template: "quote" as TemplateKind,
      values: { ...commonValues(parties, quote.number, quote.quoteDate, quote.totalIncl, quote.reference), "geldig tot": formatDate(quote.validUntil, "long") },
      render: () => renderQuotePdf(data),
    };
  }

  const data = await getInvoiceDocument(organization, id);
  if (!data) return { ok: false as const, message: "Deze factuur bestaat niet meer." };
  const { invoice, parties } = data;
  if (!invoice.number) return { ok: false as const, message: "Maak de factuur eerst definitief." };
  const { number } = invoice;
  const isCredit = invoice.creditsInvoiceId !== null;
  const dueDate = formatDate(invoice.dueDate, "long");
  const iban = spacedIban(parties.company.iban);
  const accountHolder = parties.company.accountHolder || parties.company.name;
  const mustPay = !isCredit && Number(invoice.totalIncl) > 0 && !invoice.settledOn;
  const values: PlaceholderValues = {
    ...commonValues(parties, number, invoice.invoiceDate, invoice.totalIncl, invoice.reference),
    vervaldatum: dueDate,
    iban,
    rekeninghouder: accountHolder,
    betaalverzoek: mustPay ? `Wilt u het bedrag uiterlijk ${dueDate} overmaken naar ${iban} ten name van ${accountHolder}, onder vermelding van ${number}?` : "",
    betaaldatum: invoice.settledOn ? formatDate(invoice.settledOn, "long") : "",
  };
  const template: TemplateKind = isCredit ? "credit" : invoice.settledBy === "payment" ? "paid" : "invoice";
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

/** Voorstel voor de mail. De gebruiker kan alles nog aanpassen. */
export async function getMailDraft(kind: DocumentKind, id: string): Promise<MailDraftResult> {
  const { organization } = await requireOrganization();
  if (!target.safeParse({ kind, id }).success) return { ok: false, message: "Dit document bestaat niet meer." };
  const account = await getMailAccount(organization.id);
  if (!account) return { ok: false, message: "Stel eerst in waarmee je e-mail verstuurt." };
  const document = await loadDocument(organization, kind, id);
  if (!document.ok) return document;

  const [[buyer], [contact], earlier, mail] = await Promise.all([
    db.select({ email: customer.email, invoiceEmail: customer.invoiceEmail }).from(customer).where(and(eq(customer.id, document.customerId), eq(customer.organizationId, organization.id))),
    db
      .select({ email: customerContact.email })
      .from(customerContact)
      .where(and(eq(customerContact.customerId, document.customerId), eq(customerContact.organizationId, organization.id), eq(customerContact.isPrimary, true))),
    getDocumentMails(organization.id, kind, id),
    composeMail(organization.id, document.template, document.values),
  ]);
  return {
    ok: true,
    draft: {
      title: document.name,
      from: `${account.fromName} <${account.fromEmail}>`,
      to: (kind === "invoice" && buyer?.invoiceEmail) || buyer?.email || contact?.email || "",
      subject: mail.subject,
      message: mail.text,
      attachment: pdfFilename(document.number),
      earlier,
    },
  };
}

const mailSchema = z.object({
  to: z
    .string()
    .transform((value) => [...new Set(value.split(/[,;\s]+/).filter(Boolean))])
    .pipe(z.array(z.email("Controleer de e-mailadressen. Zet een komma tussen meer adressen.")).min(1, "Vul een e-mailadres in.").max(10, "Gebruik maximaal 10 adressen.")),
  subject: z.string().trim().min(1, "Vul een onderwerp in.").max(200, "Gebruik maximaal 200 tekens.").regex(/^[^\r\n]*$/, "Gebruik één regel."),
  message: z.string().trim().min(1, "Vul een bericht in.").max(10_000, "Gebruik maximaal 10.000 tekens."),
});

/** Mailt de pdf. Een conceptofferte wordt daarmee verstuurd; lukt mailen niet, dan blijft het een concept. */
export async function sendDocument(kind: DocumentKind, id: string, values: Record<string, FormDataEntryValue>): Promise<SendResult> {
  const { organization, user } = await requireOrganization();
  if (!target.safeParse({ kind, id }).success) return { ok: false, message: "Dit document bestaat niet meer." };
  const parsed = mailSchema.safeParse(values);
  if (!parsed.success) {
    // Fouten per adres horen bij hetzelfde veld.
    const errors = Object.fromEntries(Object.entries(fieldErrors(parsed.error)).map(([field, message]) => [field.split(".")[0], message]));
    return { ok: false, errors };
  }

  let document = await loadDocument(organization, kind, id);
  if (!document.ok) return document;
  const wasDraft = document.isDraft;
  if (wasDraft) {
    // Eerst vastleggen, zodat de offerte niet meer kan veranderen en er geen "Concept" op de pdf staat.
    const status = await setQuoteStatus(id, "sent");
    if (!status.ok) return status;
  }

  const { to, subject, message } = parsed.data;
  const entry = {
    organizationId: organization.id,
    kind,
    [kind === "quote" ? "quoteId" : "invoiceId"]: id,
    documentNumber: document.number,
    subject,
    body: message,
    sentBy: user.id,
    sentByName: user.name,
  };
  let isSent = false;
  try {
    if (wasDraft) document = await loadDocument(organization, kind, id);
    if (!document.ok) throw new MailError(document.message);
    const attachment = { filename: pdfFilename(document.number), content: await document.render() };
    const { from, rejected, messageId, response } = await sendMail(organization.id, {
      to,
      subject,
      text: message,
      attachments: [attachment],
    });
    isSent = true;
    const recipients = to.filter((address) => !rejected.includes(address)).join(", ");
    await logMail({ ...entry, fromAddress: from, recipients, rejected: rejected.join(", "), messageId, serverResponse: response }, attachment);
    revalidatePath(paths[kind]);
    return { ok: true, rejected };
  } catch (error) {
    if (wasDraft && !isSent) await setQuoteStatus(id, "draft");
    if (!(error instanceof MailError)) throw error;
    const account = await getMailAccount(organization.id);
    await logMail({ ...entry, status: "failed", fromAddress: account?.fromEmail ?? "", recipients: to.join(", "), error: error.message });
    return { ok: false, message: error.message };
  }
}
