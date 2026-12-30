import "server-only";

import nodemailer from "nodemailer";

import { getMailAccount, type MailAccount, type MailOwner } from "@/lib/mail/account";
import { type MailContent, renderMailHtml } from "@/lib/mail/layout";
import { MailError } from "@/lib/mail/mail-error";
import { sendWithMicrosoft } from "@/lib/mail/microsoft";
import { createSmtpTransport, readPassword, toMailError } from "@/lib/mail/smtp";
import { getMailLayout } from "@/lib/mail/template-store";

export type OutgoingMail = MailContent & {
  to: string[];
  subject: string;
  attachments?: { filename: string; content: Buffer }[];
};

async function sendWith(account: MailAccount, mail: OutgoingMail): Promise<string[]> {
  const { layout, logo } = await getMailLayout(account.organizationId);
  const message = {
    from: { name: account.fromName, address: account.fromEmail },
    to: mail.to,
    bcc: account.copyToSelf ? account.fromEmail : undefined,
    subject: mail.subject,
    text: mail.link ? `${mail.text.trim()}\n\n${mail.link.label}: ${mail.link.url}\n` : mail.text,
    html: renderMailHtml(mail, layout),
    attachments: [...(mail.attachments ?? []), ...(logo ? [{ filename: "logo.png", content: logo, cid: "logo", contentDisposition: "inline" as const }] : [])],
  };
  if (account.provider === "microsoft") {
    const composer = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: "windows" });
    const built = await composer.sendMail({ ...message, bcc: undefined });
    await sendWithMicrosoft(account, built.message as Buffer);
    return [];
  }
  try {
    const transport = await createSmtpTransport(account, readPassword(account));
    const result = await transport.sendMail(message);
    const rejected = result.rejected.map(String).filter((address) => mail.to.includes(address));
    // Dan is hoogstens de kopie aan jezelf aangekomen.
    if (rejected.length === mail.to.length) throw new MailError(`De mailserver weigert ${rejected.join(", ")}. Controleer het adres.`);
    return rejected;
  } catch (error) {
    throw toMailError(error, account);
  }
}

/**
 * Verstuurt een mail namens een organisatie, of namens weFactly zelf. Gooit een MailError met een leesbare melding.
 * Geeft de adressen terug die de mailserver weigerde terwijl andere wel zijn geaccepteerd.
 */
export async function sendMail(owner: MailOwner, mail: OutgoingMail) {
  const account = await getMailAccount(owner);
  if (!account) throw new MailError("E-mail is nog niet ingesteld.");
  return sendWith(account, mail);
}
