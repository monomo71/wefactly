import "server-only";

import { and, desc, eq, max } from "drizzle-orm";

import { db } from "@/db";
import { mailMessage } from "@/db/schema";

export type DocumentKind = "quote" | "invoice";
const documentColumn = (kind: DocumentKind) => (kind === "quote" ? mailMessage.quoteId : mailMessage.invoiceId);
const dayOf = (moment: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(moment);

/** Datum van de laatste mail per offerte of factuur. */
export async function getMailedOn(organizationId: string, kind: DocumentKind) {
  const id = documentColumn(kind);
  const rows = await db
    .select({ id, sentAt: max(mailMessage.sentAt) })
    .from(mailMessage)
    .where(and(eq(mailMessage.organizationId, organizationId), eq(mailMessage.kind, kind)))
    .groupBy(id);
  return new Map(rows.flatMap((row) => (row.id && row.sentAt ? [[row.id, dayOf(row.sentAt)] as const] : [])));
}

export async function getDocumentMails(organizationId: string, kind: DocumentKind, documentId: string) {
  const rows = await db
    .select({ id: mailMessage.id, recipients: mailMessage.recipients, sentAt: mailMessage.sentAt })
    .from(mailMessage)
    .where(and(eq(mailMessage.organizationId, organizationId), eq(documentColumn(kind), documentId)))
    .orderBy(desc(mailMessage.sentAt))
    .limit(10);
  return rows.map(({ sentAt, ...row }) => ({ ...row, sentOn: dayOf(sentAt) }));
}

export async function logDocumentMail(kind: DocumentKind, documentId: string, values: { organizationId: string; recipients: string; subject: string; sentBy: string }) {
  await db.insert(mailMessage).values({ ...values, kind, [kind === "quote" ? "quoteId" : "invoiceId"]: documentId });
}
