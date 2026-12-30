import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { and, desc, eq, max } from "drizzle-orm";

import { db } from "@/db";
import { mailMessage } from "@/db/schema";
import { storagePath } from "@/lib/storage";

/** Logboek van verstuurde mails. Regels worden nooit gewijzigd of verwijderd, zodat het als bewijs kan dienen. */

export type DocumentKind = "quote" | "invoice";
const documentColumn = (kind: DocumentKind) => (kind === "quote" ? mailMessage.quoteId : mailMessage.invoiceId);
const dayOf = (moment: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(moment);
const attachmentPath = (mailId: string) => storagePath("verzonden", `${mailId}.pdf`);

/** Datum van de laatste mail per offerte of factuur. */
export async function getMailedOn(organizationId: string, kind: DocumentKind) {
  const id = documentColumn(kind);
  const rows = await db
    .select({ id, sentAt: max(mailMessage.sentAt) })
    .from(mailMessage)
    .where(and(eq(mailMessage.organizationId, organizationId), eq(mailMessage.kind, kind), eq(mailMessage.status, "sent")))
    .groupBy(id);
  return new Map(rows.flatMap((row) => (row.id && row.sentAt ? [[row.id, dayOf(row.sentAt)] as const] : [])));
}

export async function getDocumentMails(organizationId: string, kind: DocumentKind, documentId: string) {
  const rows = await db
    .select({ id: mailMessage.id, recipients: mailMessage.recipients, sentAt: mailMessage.sentAt })
    .from(mailMessage)
    .where(and(eq(mailMessage.organizationId, organizationId), eq(documentColumn(kind), documentId), eq(mailMessage.status, "sent")))
    .orderBy(desc(mailMessage.sentAt))
    .limit(10);
  return rows.map(({ sentAt, ...row }) => ({ ...row, sentOn: dayOf(sentAt) }));
}

type LogEntry = Omit<typeof mailMessage.$inferInsert, "id" | "sentAt" | "attachmentName" | "attachmentHash">;

/** Schrijft een regel in het logboek en bewaart de bijlage precies zoals die is verstuurd. */
export async function logMail(entry: LogEntry, attachment?: { filename: string; content: Buffer }) {
  const id = randomUUID();
  let stored = false;
  if (attachment) {
    try {
      await mkdir(path.dirname(attachmentPath(id)), { recursive: true, mode: 0o700 });
      await writeFile(attachmentPath(id), attachment.content, { flag: "wx", mode: 0o600 });
      stored = true;
    } catch (error) {
      // De mail is al weg, dus de regel zelf moet er hoe dan ook komen.
      console.error("Bijlage bewaren voor het logboek mislukt", error);
    }
  }
  await db.insert(mailMessage).values({
    ...entry,
    id,
    attachmentName: attachment?.filename ?? "",
    attachmentHash: attachment && stored ? createHash("sha256").update(attachment.content).digest("hex") : "",
  });
}

const MAX_ROWS = 2000;

export async function getMailLog(organizationId: string) {
  const rows = await db
    .select({
      id: mailMessage.id,
      kind: mailMessage.kind,
      template: mailMessage.template,
      documentNumber: mailMessage.documentNumber,
      recipients: mailMessage.recipients,
      subject: mailMessage.subject,
      status: mailMessage.status,
      sentAt: mailMessage.sentAt,
    })
    .from(mailMessage)
    .where(eq(mailMessage.organizationId, organizationId))
    .orderBy(desc(mailMessage.sentAt))
    .limit(MAX_ROWS);
  return rows.map(({ sentAt, ...row }) => ({ ...row, sentAt: sentAt.getTime() }));
}
export type MailLogRow = Awaited<ReturnType<typeof getMailLog>>[number];

const ofMail = (organizationId: string, id: string) => and(eq(mailMessage.id, id), eq(mailMessage.organizationId, organizationId));

export async function getMailLogEntry(organizationId: string, id: string) {
  const [row] = await db.select().from(mailMessage).where(ofMail(organizationId, id));
  if (!row) return null;
  const { sentAt, fromAddress, recipients, rejected, subject, body, attachmentName, attachmentHash, messageId, serverResponse, error, sentByName, status } = row;
  return { id, sentAt: sentAt.getTime(), fromAddress, recipients, rejected, subject, body, attachmentName, attachmentHash, messageId, serverResponse, error, sentByName, status };
}
export type MailLogEntry = NonNullable<Awaited<ReturnType<typeof getMailLogEntry>>>;

export async function readSentAttachment(organizationId: string, id: string) {
  const [row] = await db.select({ name: mailMessage.attachmentName, hash: mailMessage.attachmentHash }).from(mailMessage).where(ofMail(organizationId, id));
  if (!row?.hash) return null;
  return { name: row.name, content: await readFile(attachmentPath(id)) };
}
