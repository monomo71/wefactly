import "server-only";

import nodemailer from "nodemailer";
import QRCode from "qrcode";

import { getMailAccount, getNewsletterAccount, type MailAccount, type MailOwner } from "@/lib/mail/account";
import { type MailContent, renderMailHtml } from "@/lib/mail/layout";
import { MailError } from "@/lib/mail/mail-error";
import { sendWithMicrosoft } from "@/lib/mail/microsoft";
import { createSmtpTransport, readPassword, toMailError } from "@/lib/mail/smtp";
import { getMailLayout } from "@/lib/mail/template-store";

export type OutgoingMail = MailContent & {
  to: string[];
  subject: string;
  attachments?: { filename: string; content: Buffer }[];
  /** Een mail die zelf al is opgemaakt, zoals een nieuwsbrief. Dan vervalt de standaardbrief. */
  design?: { html: string; images: { cid: string; filename: string; content: Buffer }[] };
  /** Alleen bij een mailing: hiermee toont het mailprogramma zelf een knop om af te melden. Er gaat dan geen kopie naar jezelf. */
  unsubscribeUrl?: string;
  /** Waar een antwoord heen gaat, als dat niet het gewone antwoordadres is. */
  replyTo?: string;
};

/** Wat er bekend is over de verzending, voor het logboek. */
export type Delivery = { from: string; rejected: string[]; messageId: string; response: string };

async function sendWith(account: MailAccount, mail: OutgoingMail): Promise<Delivery> {
  const from = account.fromEmail;
  const { layout, logo } = await getMailLayout(account.organizationId);
  // De code zit in de mail zelf, want veel mailprogramma's laden geen plaatjes van internet.
  const qr = mail.payment ? await QRCode.toBuffer(mail.payment.url, { errorCorrectionLevel: "M", margin: 2, scale: 8 }) : null;
  const content = mail.payment ? { ...mail, payment: { url: mail.payment.url, qr: "cid:betaalcode" } } : mail;
  const text = [mail.text.trim(), mail.link && `${mail.link.label}: ${mail.link.url}`, mail.payment && `Direct online betalen: ${mail.payment.url}`].filter(Boolean).join("\n\n");
  const message = {
    from: { name: account.fromName, address: account.fromEmail },
    to: mail.to,
    replyTo: mail.replyTo || account.replyTo || undefined,
    headers: mail.unsubscribeUrl ? { "List-Unsubscribe": `<${mail.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined,
    bcc: account.copyToSelf && !mail.unsubscribeUrl && !mail.to.includes(account.fromEmail) ? account.fromEmail : undefined,
    subject: mail.subject,
    text,
    html: mail.design?.html ?? renderMailHtml(content, layout),
    attachments: [...(mail.attachments ?? []), ...(mail.design?.images ?? []).map((image) => ({ ...image, contentDisposition: "inline" as const })), ...(logo && !mail.design ? [{ filename: "logo.png", content: logo, cid: "logo", contentDisposition: "inline" as const }] : []), ...(qr ? [{ filename: "betaalcode.png", content: qr, cid: "betaalcode", contentDisposition: "inline" as const }] : [])],
  };
  if (account.provider === "microsoft") {
    const composer = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: "windows" });
    const built = await composer.sendMail({ ...message, bcc: undefined });
    await sendWithMicrosoft(account, built.message as Buffer);
    return { from, rejected: [], messageId: "", response: "Aangenomen door Microsoft 365" };
  }
  try {
    const transport = await createSmtpTransport(account, readPassword(account));
    const result = await transport.sendMail(message);
    const rejected = result.rejected.map(String).filter((address) => mail.to.includes(address));
    // Dan is hoogstens de kopie aan jezelf aangekomen.
    if (rejected.length === mail.to.length) throw new MailError(`De mailserver weigert ${rejected.join(", ")}. Controleer het adres.`, "recipient");
    return { from, rejected, messageId: result.messageId, response: result.response };
  } catch (error) {
    throw toMailError(error, account);
  }
}

/** Verstuurt een nieuwsbrief, via het aparte verzendadres als dat er is. */
export async function sendNewsletterMail(mail: OutgoingMail): Promise<Delivery> {
  const account = await getNewsletterAccount();
  if (!account) throw new MailError("E-mail is nog niet ingesteld.", "account");
  return sendWith(account, mail);
}

/**
 * Verstuurt een mail namens een organisatie, of namens weFactly zelf. Gooit een MailError met een leesbare melding.
 * In `rejected` staan de adressen die de mailserver weigerde terwijl andere wel zijn geaccepteerd.
 */
export async function sendMail(owner: MailOwner, mail: OutgoingMail): Promise<Delivery> {
  const account = await getMailAccount(owner);
  if (!account) throw new MailError("E-mail is nog niet ingesteld.");
  return sendWith(account, mail);
}
