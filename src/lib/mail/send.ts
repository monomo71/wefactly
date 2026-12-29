import "server-only";

import nodemailer from "nodemailer";

import { getMailAccount, type MailAccount, type MailOwner } from "@/lib/mail/account";
import { MailError } from "@/lib/mail/mail-error";
import { sendWithMicrosoft } from "@/lib/mail/microsoft";
import { createSmtpTransport, readPassword, toMailError } from "@/lib/mail/smtp";

export type OutgoingMail = {
  to: string[];
  subject: string;
  /** Gewone tekst. Een lege regel begint een nieuwe alinea. */
  text: string;
  /** Knop onder de tekst. */
  link?: { label: string; url: string };
  attachments?: { filename: string; content: Buffer }[];
};

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);

function toHtml({ text, link }: OutgoingMail) {
  const paragraphs = text.trim().split(/\n{2,}/).map((part) => `<p style="margin:0 0 16px">${escapeHtml(part).replace(/\n/g, "<br>")}</p>`);
  if (link) {
    const url = escapeHtml(link.url);
    paragraphs.push(
      `<p style="margin:24px 0"><a href="${url}" style="display:inline-block;background:#111;color:#fff;padding:12px 20px;text-decoration:none">${escapeHtml(link.label)}</a></p>`,
      `<p style="margin:0;font-size:13px;color:#555">Werkt de knop niet? Open dan deze link:<br><a href="${url}" style="color:#555">${url}</a></p>`,
    );
  }
  return `<!doctype html><html lang="nl"><body style="margin:0;padding:24px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#111">${paragraphs.join("")}</body></html>`;
}

async function sendWith(account: MailAccount, mail: OutgoingMail): Promise<string[]> {
  const message = {
    from: { name: account.fromName, address: account.fromEmail },
    to: mail.to,
    bcc: account.copyToSelf ? account.fromEmail : undefined,
    subject: mail.subject,
    text: mail.link ? `${mail.text.trim()}\n\n${mail.link.label}: ${mail.link.url}\n` : mail.text,
    html: toHtml(mail),
    attachments: mail.attachments,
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
