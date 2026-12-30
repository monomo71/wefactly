import "server-only";

import { and, between, desc, eq, gte, inArray, isNull, lt, ne, notExists, notInArray, or, type SQL } from "drizzle-orm";

import { db } from "@/db";
import { invoice, notification, notificationRead, quote } from "@/db/schema";
import { addDays, formatDate, today } from "@/lib/dates";
import { getDue, toDueFields } from "@/lib/invoice";
import { formatEuro } from "@/lib/price";

export type NotificationItem = { id: string; title: string; body: string; href: string; createdOn: string; isRead: boolean };

type NewNotification = Omit<typeof notification.$inferInsert, "id" | "createdAt">;
type AutomaticKind = "invoice_overdue" | "quote_expiring" | "quote_expired";

const EXPIRING_DAYS = 3;
const KEEP_DAYS = 30;
const MAX_ITEMS = 100;

/** Zet nieuwe meldingen klaar en haalt weg wat niet meer speelt, zoals een factuur die intussen is betaald. */
async function replaceAutomatic(organizationId: string, kind: AutomaticKind, items: Pick<NewNotification, "subjectKey" | "title" | "body" | "href">[]) {
  const keys = items.map((item) => item.subjectKey);
  await db
    .delete(notification)
    .where(and(eq(notification.organizationId, organizationId), eq(notification.kind, kind), keys.length > 0 ? notInArray(notification.subjectKey, keys) : undefined));
  if (items.length > 0) await db.insert(notification).values(items.map((item) => ({ ...item, organizationId, kind }))).onConflictDoNothing();
}

async function syncInvoices(organizationId: string, date: string) {
  const rows = await db
    .select()
    .from(invoice)
    .where(and(eq(invoice.organizationId, organizationId), eq(invoice.status, "final"), isNull(invoice.settledOn), isNull(invoice.creditsInvoiceId)));
  await replaceAutomatic(
    organizationId,
    "invoice_overdue",
    rows.flatMap((row) => {
      const due = getDue(toDueFields(row), date);
      if (!due) return [];
      const isDeposit = due.term === "deposit";
      return {
        subjectKey: isDeposit ? `${row.id}:deposit` : row.id,
        title: isDeposit ? `Aanbetaling van factuur ${row.number} is te laat` : `Factuur ${row.number} is verlopen`,
        body: `${row.parties?.customer.name} moest ${formatEuro(due.amount)} uiterlijk ${formatDate(due.dueDate, "long")} betalen.`,
        href: `/facturen?bekijk=${row.id}`,
      };
    }),
  );
}

async function syncQuotes(organizationId: string, date: string) {
  const find = (period: SQL) =>
    db
      .select({ id: quote.id, number: quote.number, validUntil: quote.validUntil, totalIncl: quote.totalIncl, parties: quote.parties })
      .from(quote)
      .where(
        and(
          eq(quote.organizationId, organizationId),
          eq(quote.status, "sent"),
          period,
          notExists(
            db
              .select({ id: invoice.id })
              .from(invoice)
              .where(and(eq(invoice.organizationId, quote.organizationId), eq(invoice.quoteId, quote.id), or(isNull(invoice.settledBy), ne(invoice.settledBy, "credit")))),
          ),
        ),
      );
  const [expiring, expired] = await Promise.all([
    find(between(quote.validUntil, date, addDays(date, EXPIRING_DAYS))),
    // Oudere offertes zijn geen nieuws meer.
    find(and(lt(quote.validUntil, date), gte(quote.validUntil, addDays(date, -KEEP_DAYS)))!),
  ]);
  // Met de datum erbij, zodat een verlengde offerte later opnieuw een melding geeft.
  const describe = (row: (typeof expiring)[number], title: string, body: string) => ({
    subjectKey: `${row.id}:${row.validUntil}`,
    title,
    body: `${row.parties?.customer.name}, ${formatEuro(Number(row.totalIncl))}. ${body}`,
    href: `/offertes?bekijk=${row.id}`,
  });
  await replaceAutomatic(
    organizationId,
    "quote_expiring",
    expiring.map((row) => describe(row, `Offerte ${row.number} verloopt bijna`, `De offerte is geldig tot en met ${formatDate(row.validUntil, "long")}.`)),
  );
  await replaceAutomatic(
    organizationId,
    "quote_expired",
    expired.map((row) => describe(row, `Offerte ${row.number} is verlopen`, `De offerte was geldig tot en met ${formatDate(row.validUntil, "long")}.`)),
  );
}

export async function getNotifications(organizationId: string, userId: string): Promise<NotificationItem[]> {
  const date = today();
  await Promise.all([
    syncInvoices(organizationId, date),
    syncQuotes(organizationId, date),
    db
      .delete(notification)
      .where(and(eq(notification.organizationId, organizationId), inArray(notification.kind, ["member_joined", "reminder_failed", "payment_received", "payment_returned", "plan_failed", "platform_visit", "ticket_reply"]), lt(notification.createdAt, new Date(Date.now() - KEEP_DAYS * 24 * 60 * 60 * 1000)))),
  ]);
  const rows = await db
    .select({ item: notification, readAt: notificationRead.readAt })
    .from(notification)
    .leftJoin(notificationRead, and(eq(notificationRead.notificationId, notification.id), eq(notificationRead.userId, userId)))
    .where(and(eq(notification.organizationId, organizationId), or(isNull(notification.actorId), ne(notification.actorId, userId)), or(isNull(notification.recipientId), eq(notification.recipientId, userId))))
    .orderBy(desc(notification.createdAt), desc(notification.id))
    .limit(MAX_ITEMS);
  return rows.map(({ item, readAt }) => ({
    id: item.id,
    title: item.title,
    body: item.body,
    href: item.href,
    createdOn: item.createdAt.toLocaleDateString("nl-NL", { day: "numeric", month: "long", timeZone: "Europe/Amsterdam" }),
    isRead: readAt !== null,
  }));
}

export async function markNotificationsRead(organizationId: string, userId: string, ids: string[]) {
  if (ids.length === 0) return;
  const own = await db
    .select({ id: notification.id })
    .from(notification)
    .where(and(eq(notification.organizationId, organizationId), inArray(notification.id, ids)));
  if (own.length > 0) await db.insert(notificationRead).values(own.map(({ id }) => ({ notificationId: id, userId }))).onConflictDoNothing();
}

export async function notifyMemberJoined(organizationId: string, member: { id: string; userId: string; name: string; email: string }) {
  await db
    .insert(notification)
    .values({
      organizationId,
      kind: "member_joined",
      subjectKey: member.id,
      title: `${member.name} doet mee`,
      body: `${member.name} (${member.email}) heeft de uitnodiging geaccepteerd.`,
      href: "/instellingen/gebruikers",
      actorId: member.userId,
    })
    .onConflictDoNothing();
}
