"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { quote } from "@/db/schema";
import { refused } from "@/lib/access";
import { pdfFilename } from "@/lib/document-pdf";
import { type FieldErrors, fieldErrors } from "@/lib/form-result";
import { getMailAccount } from "@/lib/mail/account";
import { composeDocument, deliverDocument, getRecipient, loadDocument, type MailPurpose } from "@/lib/mail/documents";
import { type DocumentKind, getDocumentMails } from "@/lib/mail/log";
import { getPayLink } from "@/lib/online-payments";
import { reminderLabels, reminderSteps } from "@/lib/reminders";
import { requireOrganization } from "@/lib/session";

import { setQuoteStatus } from "../offertes/actions";

export type MailDraft = {
  title: string;
  from: string;
  to: string;
  subject: string;
  message: string;
  attachment: string;
  /** Er kan een betaalknop met QR-code mee. */
  canPayOnline: boolean;
  earlier: { id: string; recipients: string; sentOn: string }[];
};
export type MailDraftResult = { ok: true; draft: MailDraft } | { ok: false; message: string };
/** `rejected` zijn adressen die de mailserver weigerde terwijl de rest wel is verstuurd. */
export type SendResult = { ok: true; rejected: string[] } | { ok: false; message?: string; errors?: FieldErrors };

const target = z.object({ kind: z.enum(["quote", "invoice"]), id: z.uuid() });
const paths = { quote: "/offertes", invoice: "/facturen" };
const purposeSchema = z
  .discriminatedUnion("type", [
    z.object({ type: z.literal("thanks") }),
    z.object({ type: z.literal("quoteReminder") }),
    z.object({ type: z.literal("reminder"), step: z.enum(reminderSteps), costs: z.number().min(0).max(100_000) }),
  ])
  .optional();

/** Voorstel voor de mail. De gebruiker kan alles nog aanpassen. */
export async function getMailDraft(kind: DocumentKind, id: string, purpose?: MailPurpose): Promise<MailDraftResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!target.safeParse({ kind, id }).success || !purposeSchema.safeParse(purpose).success) return { ok: false, message: "Dit document bestaat niet meer." };
  const account = await getMailAccount(organization.id);
  if (!account) return { ok: false, message: "Stel eerst in waarmee je e-mail verstuurt." };
  const document = await loadDocument(organization, kind, id, purpose);
  if (!document.ok) return document;

  const [to, earlier, mail, payLink] = await Promise.all([
    getRecipient(organization.id, kind, document.customerId),
    getDocumentMails(organization.id, kind, id),
    composeDocument(organization.id, document),
    kind === "invoice" ? getPayLink(organization.id, id) : null,
  ]);
  const label = purpose?.type === "reminder" ? reminderLabels[purpose.step] : purpose?.type === "quoteReminder" ? "Herinnering" : null;
  return {
    ok: true,
    draft: {
      title: label ? `${label} voor ${document.number}` : document.name,
      from: `${account.fromName} <${account.fromEmail}>`,
      to,
      subject: mail.subject,
      message: mail.text,
      attachment: pdfFilename(document.number),
      canPayOnline: payLink !== null,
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
export async function sendDocument(kind: DocumentKind, id: string, values: Record<string, FormDataEntryValue>, purpose?: MailPurpose): Promise<SendResult> {
  const { organization, user } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!target.safeParse({ kind, id }).success || !purposeSchema.safeParse(purpose).success) return { ok: false, message: "Dit document bestaat niet meer." };
  const parsed = mailSchema.safeParse(values);
  if (!parsed.success) {
    // Fouten per adres horen bij hetzelfde veld.
    const errors = Object.fromEntries(Object.entries(fieldErrors(parsed.error)).map(([field, message]) => [field.split(".")[0], message]));
    return { ok: false, errors };
  }

  let document = await loadDocument(organization, kind, id, purpose);
  if (!document.ok) return document;
  const wasDraft = document.isDraft;
  if (wasDraft) {
    // Eerst vastleggen, zodat de offerte niet meer kan veranderen en er geen "Concept" op de pdf staat.
    const status = await setQuoteStatus(id, "sent");
    if (!status.ok) return status;
  }

  const { to, subject, message } = parsed.data;
  let isSent = false;
  try {
    if (wasDraft) document = await loadDocument(organization, kind, id);
    if (!document.ok) return document;
    const payLink = kind === "invoice" && "payOnline" in values ? await getPayLink(organization.id, id) : null;
    const result = await deliverDocument({ payLink, organization, kind, id, document, purpose, to, subject, message, sender: user });
    isSent = result.ok;
    if (isSent && purpose?.type === "quoteReminder") {
      // De automaat hoeft deze offerte dan niet nog eens te doen.
      await db.update(quote).set({ remindedFor: quote.validUntil }).where(and(eq(quote.id, id), eq(quote.organizationId, organization.id)));
    }
    revalidatePath(paths[kind]);
    return result;
  } finally {
    if (wasDraft && !isSent) await setQuoteStatus(id, "draft");
  }
}
