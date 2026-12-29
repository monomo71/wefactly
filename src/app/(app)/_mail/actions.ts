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
import { type DocumentKind, getDocumentMails, logDocumentMail } from "@/lib/mail/log";
import { MailError } from "@/lib/mail/mail-error";
import { sendMail } from "@/lib/mail/send";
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
export type MailDraftResult = { ok: true; draft: MailDraft } | { ok: false; message: string; needsSetup?: boolean };
/** `rejected` zijn adressen die de mailserver weigerde terwijl de rest wel is verstuurd. */
export type SendResult = { ok: true; rejected: string[] } | { ok: false; message?: string; errors?: FieldErrors };

const target = z.object({ kind: z.enum(["quote", "invoice"]), id: z.uuid() });
const paths = { quote: "/offertes", invoice: "/facturen" };
const compose = (parties: InvoiceParties, ...parts: string[]) =>
  [`Beste ${parties.customer.contactName || parties.customer.name},`, ...parts, `Met vriendelijke groet,\n\n${parties.company.name}`].join("\n\n");

type Organization = { id: string; name: string };

/** De onderdelen van de mail, of een melding als dit document niet verstuurd kan worden. */
async function loadDocument(organization: Organization, kind: DocumentKind, id: string) {
  if (kind === "quote") {
    const data = await getQuoteDocument(organization, id);
    if (!data) return { ok: false as const, message: "Deze offerte bestaat niet meer." };
    const { quote, parties } = data;
    if (quote.status === "declined") return { ok: false as const, message: "Deze offerte is afgewezen. Zet hem eerst terug naar verstuurd." };
    return {
      ok: true as const,
      number: quote.number,
      name: `Offerte ${quote.number}`,
      customerId: quote.customerId,
      isDraft: quote.status === "draft",
      companyName: parties.company.name,
      message: compose(
        parties,
        `In de bijlage vindt u offerte ${quote.number} van ${formatEuro(Number(quote.totalIncl))} inclusief btw. De offerte is geldig tot en met ${formatDate(quote.validUntil, "long")}.`,
        "Wilt u akkoord geven of heeft u vragen? Beantwoord dan deze e-mail.",
      ),
      render: () => renderQuotePdf(data),
    };
  }

  const data = await getInvoiceDocument(organization, id);
  if (!data) return { ok: false as const, message: "Deze factuur bestaat niet meer." };
  const { invoice, parties } = data;
  if (!invoice.number) return { ok: false as const, message: "Maak de factuur eerst definitief." };
  const { number } = invoice;
  const { company } = parties;
  const isCredit = invoice.creditsInvoiceId !== null;
  const total = Number(invoice.totalIncl);
  const name = `${isCredit ? "Creditfactuur" : "Factuur"} ${number}`;
  const parts = [`In de bijlage vindt u ${name.toLowerCase().replace(number.toLowerCase(), number)} van ${formatEuro(total)} inclusief btw.`];
  if (!isCredit && total > 0 && !invoice.settledOn) {
    parts.push(`Wilt u het bedrag uiterlijk ${formatDate(invoice.dueDate, "long")} overmaken naar ${spacedIban(company.iban)} ten name van ${company.accountHolder || company.name}, onder vermelding van ${number}?`);
  }
  parts.push("Heeft u vragen? Beantwoord dan deze e-mail.");
  return { ok: true as const, number, name, customerId: invoice.customerId, isDraft: false, companyName: company.name, message: compose(parties, ...parts), render: () => renderInvoicePdf(data) };
}

/** Voorstel voor de mail. De gebruiker kan alles nog aanpassen. */
export async function getMailDraft(kind: DocumentKind, id: string): Promise<MailDraftResult> {
  const { organization } = await requireOrganization();
  if (!target.safeParse({ kind, id }).success) return { ok: false, message: "Dit document bestaat niet meer." };
  const account = await getMailAccount(organization.id);
  if (!account) return { ok: false, needsSetup: true, message: "Stel eerst in waarmee je e-mail verstuurt." };
  const document = await loadDocument(organization, kind, id);
  if (!document.ok) return document;

  const [[buyer], [contact], earlier] = await Promise.all([
    db.select({ email: customer.email }).from(customer).where(and(eq(customer.id, document.customerId), eq(customer.organizationId, organization.id))),
    db
      .select({ email: customerContact.email })
      .from(customerContact)
      .where(and(eq(customerContact.customerId, document.customerId), eq(customerContact.organizationId, organization.id), eq(customerContact.isPrimary, true))),
    getDocumentMails(organization.id, kind, id),
  ]);
  return {
    ok: true,
    draft: {
      title: document.name,
      from: `${account.fromName} <${account.fromEmail}>`,
      to: buyer?.email || contact?.email || "",
      subject: `${document.name} van ${document.companyName}`,
      message: document.message,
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

  let isSent = false;
  try {
    if (wasDraft) document = await loadDocument(organization, kind, id);
    if (!document.ok) throw new MailError(document.message);
    const { to, subject, message } = parsed.data;
    const rejected = await sendMail(organization.id, {
      to,
      subject,
      text: message,
      attachments: [{ filename: pdfFilename(document.number), content: await document.render() }],
    });
    isSent = true;
    const recipients = to.filter((address) => !rejected.includes(address)).join(", ");
    await logDocumentMail(kind, id, { organizationId: organization.id, recipients, subject, sentBy: user.id });
    revalidatePath(paths[kind]);
    return { ok: true, rejected };
  } catch (error) {
    if (wasDraft && !isSent) await setQuoteStatus(id, "draft");
    if (!(error instanceof MailError)) throw error;
    return { ok: false, message: error.message };
  }
}
