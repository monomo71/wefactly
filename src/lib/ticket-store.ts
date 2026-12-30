import "server-only";

import { and, asc, desc, eq, gt } from "drizzle-orm";
import { after } from "next/server";
import { z } from "zod";

import { db } from "@/db";
import { member, notification, organization, ticket, ticketMessage, user } from "@/db/schema";
import { formatMoment } from "@/lib/dates";
import { type FormResult, invalid } from "@/lib/form-result";
import { IMAGE_ERROR } from "@/lib/image-rules";
import { deleteImage, storeImage } from "@/lib/images";
import { sendTicketReceivedMail, sendTicketReplyMail } from "@/lib/mail/platform";
import { getOwners } from "@/lib/restrictions";
import { customerStatusLabel, firstStatus, isFinished, nextStatus, statusesOf, type TicketKind, ticketKinds, type TicketStatus, ticketStatuses } from "@/lib/tickets";
import { PLATFORM_NAME } from "@/lib/visits";

/** Tickets lezen en schrijven. Een bedrijf komt hier alleen via een `Scope`, zodat het nooit bij een ander ticket kan. */

/** Een eigenaar of beheerder ziet alle tickets van het bedrijf, een medewerker alleen die van zichzelf. */
export type Scope = { organizationId: string; userId: string | null };
type Failed = Extract<FormResult, { ok: false }>;
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const MAX_TICKETS_PER_DAY = 20;
const MAX_MESSAGES_PER_DAY = 200;
const DAY_MS = 24 * 60 * 60_000;
const GONE: Failed = { ok: false, message: "Dit ticket bestaat niet meer." };
const TOO_MANY: Failed = { ok: false, message: "Je hebt vandaag al veel berichten gestuurd. Probeer het morgen opnieuw." };

const inScope = (scope: Scope) => and(eq(ticket.organizationId, scope.organizationId), scope.userId ? eq(ticket.createdById, scope.userId) : undefined);
const isId = (id: string) => z.uuid().safeParse(id).success;

const columns = {
  id: ticket.id,
  number: ticket.number,
  kind: ticket.kind,
  status: ticket.status,
  subject: ticket.subject,
  createdByName: ticket.createdByName,
  organizationName: organization.name,
  lastMessageAt: ticket.lastMessageAt,
  unreadByCustomer: ticket.unreadByCustomer,
  unreadByPlatform: ticket.unreadByPlatform,
};

/** Alle tickets, of alleen die van een bedrijf. De laatste bovenaan. */
export async function listTickets(scope: Scope | null) {
  const rows = await db
    .select(columns)
    .from(ticket)
    .innerJoin(organization, eq(organization.id, ticket.organizationId))
    .where(scope ? inScope(scope) : undefined)
    .orderBy(desc(ticket.lastMessageAt))
    .limit(2000);
  return rows.map(({ lastMessageAt, unreadByCustomer, unreadByPlatform, ...row }) => ({ ...row, isUnread: scope ? unreadByCustomer : unreadByPlatform, lastMessageAt: lastMessageAt.getTime(), lastMessageLabel: formatMoment(lastMessageAt) }));
}
export type TicketRow = Awaited<ReturnType<typeof listTickets>>[number];

export const countUnreadTickets = () => db.$count(ticket, eq(ticket.unreadByPlatform, true));

/** Eén ticket met het gesprek. Zonder `scope` voor Beheer, met de notities erbij. `markRead` zet het op gelezen. */
export async function getTicket(id: string, scope: Scope | null, { markRead = true } = {}) {
  if (!isId(id)) return null;
  const [row] = await db
    .select({ ...columns, organizationId: ticket.organizationId, createdAt: ticket.createdAt, email: user.email })
    .from(ticket)
    .innerJoin(organization, eq(organization.id, ticket.organizationId))
    .leftJoin(user, eq(user.id, ticket.createdById))
    .where(and(eq(ticket.id, id), scope ? inScope(scope) : undefined));
  if (!row) return null;
  if (markRead && (scope ? row.unreadByCustomer : row.unreadByPlatform)) await db.update(ticket).set(scope ? { unreadByCustomer: false } : { unreadByPlatform: false }).where(eq(ticket.id, id));
  const messages = await db
    .select()
    .from(ticketMessage)
    .where(and(eq(ticketMessage.ticketId, id), scope ? eq(ticketMessage.isInternal, false) : undefined))
    .orderBy(asc(ticketMessage.createdAt), asc(ticketMessage.id));
  return {
    id: row.id,
    number: row.number,
    kind: row.kind,
    status: row.status,
    subject: row.subject,
    organizationName: row.organizationName,
    createdByName: row.createdByName,
    email: row.email,
    createdLabel: formatMoment(row.createdAt),
    messages: messages.map((item) => ({
      id: item.id,
      isOwn: item.author === (scope ? "customer" : "platform"),
      isInternal: item.isInternal,
      // Het bedrijf ziet dat het de beheerder van weFactly was, niet wie precies.
      name: scope && item.author === "platform" ? PLATFORM_NAME : item.authorName,
      body: item.body,
      imageId: item.imageId,
      createdLabel: formatMoment(item.createdAt),
    })),
  };
}
export type TicketDetails = NonNullable<Awaited<ReturnType<typeof getTicket>>>;
export type TicketResult = { ok: true; ticket: TicketDetails } | Failed;

/** Mag deze afbeelding worden getoond? Een afbeelding bij een notitie is alleen voor Beheer. */
export async function canSeeTicketImage(imageId: string, scope: Scope | null) {
  const [found] = await db
    .select({ id: ticketMessage.id })
    .from(ticketMessage)
    .innerJoin(ticket, eq(ticket.id, ticketMessage.ticketId))
    .where(and(eq(ticketMessage.imageId, imageId), scope ? and(inScope(scope), eq(ticketMessage.isInternal, false)) : undefined));
  return Boolean(found);
}

const bodyText = z.string().transform((value) => value.replace(/\r\n/g, "\n").trim()).pipe(z.string().max(5000, "Gebruik maximaal 5000 tekens."));
const kindSchema = z.enum(Object.keys(ticketKinds) as [TicketKind, ...TicketKind[]], "Kies een soort.");
const newTicketSchema = z.object({
  kind: kindSchema,
  subject: z.string().trim().min(3, "Vul een onderwerp in.").max(150, "Gebruik maximaal 150 tekens.").regex(/^[^\r\n]*$/, "Gebruik één regel."),
  body: bodyText.refine((value) => value.length > 0, "Schrijf hier je bericht."),
});

/** Bewaart de meegestuurde afbeelding zolang `save` lukt. */
async function withImage<Result extends { ok: boolean }>(data: FormData, save: (imageId: string | null) => Promise<Result>): Promise<Result | Failed> {
  const upload = data.get("image");
  const hasUpload = upload instanceof File && upload.size > 0;
  const imageId = hasUpload ? await storeImage("tickets", upload) : null;
  if (hasUpload && !imageId) return { ok: false, errors: { image: IMAGE_ERROR } };
  let isSaved = false;
  try {
    const result = await save(imageId);
    isSaved = result.ok;
    return result;
  } finally {
    if (imageId && !isSaved) await deleteImage("tickets", imageId);
  }
}

const recentMessages = (tx: Transaction, organizationId: string) =>
  tx
    .select({ id: ticketMessage.id })
    .from(ticketMessage)
    .innerJoin(ticket, eq(ticket.id, ticketMessage.ticketId))
    .where(and(eq(ticket.organizationId, organizationId), eq(ticketMessage.author, "customer"), gt(ticketMessage.createdAt, new Date(Date.now() - DAY_MS))))
    .limit(MAX_MESSAGES_PER_DAY);

/** Vergrendelt het bedrijf, zodat ook tegelijk versturen niet over de grens komt. */
const lockOrganization = (tx: Transaction, organizationId: string) => tx.select({ id: organization.id }).from(organization).where(eq(organization.id, organizationId)).for("no key update");

type Author = { id: string; name: string };
type Sender = { id: string; name: string };

function tellPlatform(owner: Sender, row: { id: string; number: number; kind: TicketKind; subject: string }, body: string) {
  after(() => sendTicketReceivedMail(row.id, { organisatie: owner.name, ticket: String(row.number), soort: ticketKinds[row.kind].label.toLowerCase(), onderwerp: row.subject, bericht: body }));
}

/** Een nieuw ticket van een bedrijf. */
export async function createTicket(owner: Sender, author: Author, data: FormData): Promise<{ ok: true; id: string } | Failed> {
  const parsed = newTicketSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return invalid(parsed.error) as Failed;
  const { kind, subject, body } = parsed.data;
  return withImage(data, async (imageId) => {
    const created = await db.transaction(async (tx) => {
      await lockOrganization(tx, owner.id);
      const today = await tx.$count(ticket, and(eq(ticket.organizationId, owner.id), gt(ticket.createdAt, new Date(Date.now() - DAY_MS))));
      if (today >= MAX_TICKETS_PER_DAY || (await recentMessages(tx, owner.id)).length >= MAX_MESSAGES_PER_DAY) return null;
      const [row] = await tx.insert(ticket).values({ organizationId: owner.id, kind, subject, status: firstStatus(kind), createdById: author.id, createdByName: author.name }).returning();
      await tx.insert(ticketMessage).values({ ticketId: row.id, author: "customer", authorId: author.id, authorName: author.name, body, imageId });
      return row;
    });
    if (!created) return TOO_MANY;
    tellPlatform(owner, created, body);
    return { ok: true as const, id: created.id };
  });
}

/** Een antwoord van het bedrijf. `isSolved` sluit de vraag. Een antwoord op een afgeronde vraag opent hem weer. */
export async function replyAsCustomer(id: string, scope: Scope, owner: Sender, author: Author, data: FormData, isSolved: boolean): Promise<TicketResult> {
  if (!isId(id)) return GONE;
  const parsed = z.object({ body: bodyText }).safeParse({ body: String(data.get("body") ?? "") });
  if (!parsed.success) return invalid(parsed.error) as Failed;
  const { body } = parsed.data;
  if (!body && !isSolved) return { ok: false, errors: { body: "Schrijf hier je bericht." } };
  const result = await withImage(data, async (imageId): Promise<{ ok: true } | Failed> => {
    const text = body || (isSolved ? "Mijn vraag is opgelost." : "");
    const saved = await db.transaction(async (tx) => {
      await lockOrganization(tx, owner.id);
      const [row] = await tx.select().from(ticket).where(and(eq(ticket.id, id), inScope(scope))).for("update");
      if (!row) return GONE;
      if ((await recentMessages(tx, owner.id)).length >= MAX_MESSAGES_PER_DAY) return TOO_MANY;
      const status: TicketStatus = row.kind === "idea" ? row.status : isSolved ? "solved" : row.status === "new" ? "new" : "open";
      await tx.insert(ticketMessage).values({ ticketId: id, author: "customer", authorId: author.id, authorName: author.name, body: text, imageId });
      await tx.update(ticket).set({ status, unreadByPlatform: true, unreadByCustomer: false, lastMessageAt: new Date() }).where(eq(ticket.id, id));
      return { ok: true as const, row };
    });
    if (!saved.ok) return saved;
    tellPlatform(owner, saved.row, text);
    return { ok: true };
  });
  if (!result.ok) return result;
  const details = await getTicket(id, scope);
  return details ? { ok: true, ticket: details } : GONE;
}

/** Mail en melding aan wie het ticket heeft gemaakt. Werkt diegene er niet meer, dan krijgen de eigenaars de mail. */
async function tellCustomer(id: string, key: string, text: string) {
  const [row] = await db
    .select({ subject: ticket.subject, number: ticket.number, organizationId: ticket.organizationId, organizationName: organization.name, userId: member.userId, name: user.name, email: user.email })
    .from(ticket)
    .innerJoin(organization, eq(organization.id, ticket.organizationId))
    .leftJoin(member, and(eq(member.organizationId, ticket.organizationId), eq(member.userId, ticket.createdById)))
    .leftJoin(user, eq(user.id, member.userId))
    .where(eq(ticket.id, id));
  if (!row) return;
  if (row.userId) {
    await db
      .insert(notification)
      .values({ organizationId: row.organizationId, kind: "ticket_reply", subjectKey: key, title: `Bericht over: ${row.subject}`, body: text.length > 300 ? `${text.slice(0, 300)}...` : text, href: `/hulp?bekijk=${id}`, recipientId: row.userId })
      .onConflictDoNothing();
  }
  const people = row.name && row.email ? [{ name: row.name, email: row.email }] : await getOwners(row.organizationId);
  for (const person of people) await sendTicketReplyMail(person, id, { organisatie: row.organizationName, ticket: String(row.number), onderwerp: row.subject, bericht: text });
}

const answerSchema = z.object({ kind: kindSchema, status: z.string(), body: bodyText });

/** Antwoord, notitie of andere status van de beheerder. Een lege `status` betekent: vanzelf. */
export async function replyAsPlatform(id: string, author: Author, data: FormData): Promise<TicketResult> {
  if (!isId(id)) return GONE;
  const parsed = answerSchema.safeParse({ kind: data.get("kind"), status: String(data.get("status") ?? ""), body: String(data.get("body") ?? "") });
  if (!parsed.success) return invalid(parsed.error) as Failed;
  const { kind, body } = parsed.data;
  const isInternal = data.has("isInternal");
  const chosen = statusesOf(kind).find((item) => item === parsed.data.status);
  if (parsed.data.status && !chosen) return { ok: false, errors: { status: "Kies een status die bij deze soort hoort." } };

  const result = await withImage(data, async (imageId): Promise<{ ok: true } | Failed> => {
    if (imageId && !body) return { ok: false, errors: { body: "Schrijf iets bij de afbeelding." } };
    const saved = await db.transaction(async (tx) => {
      const [row] = await tx.select().from(ticket).where(eq(ticket.id, id)).for("update");
      if (!row) return GONE;
      const hasReply = body !== "" && !isInternal;
      const isKindChanged = kind !== row.kind;
      if (!body && !chosen && !isKindChanged) return { ok: false as const, errors: { body: "Schrijf een bericht of kies een andere status." } };
      const status = chosen ?? nextStatus(kind, row.status, hasReply);
      // Een nieuwe uitkomst is nieuws voor het bedrijf, ook zonder bericht erbij.
      const isNews = status !== row.status && !isKindChanged && (kind === "idea" || isFinished(status));
      const [message] = body
        ? await tx.insert(ticketMessage).values({ ticketId: id, author: "platform", isInternal, authorId: author.id, authorName: author.name, body, imageId }).returning({ id: ticketMessage.id })
        : [];
      const isVisible = hasReply || isNews;
      await tx.update(ticket).set({ kind, status, unreadByPlatform: false, ...(isVisible ? { unreadByCustomer: true, lastMessageAt: new Date() } : {}) }).where(eq(ticket.id, id));
      const news = isNews ? `De status is nu: ${customerStatusLabel(status)}.` : "";
      return { ok: true as const, text: isVisible ? [hasReply ? body : "", news].filter(Boolean).join("\n\n") : "", key: hasReply && message ? message.id : `${id}:${ticketStatuses[status].label}:${Date.now()}` };
    });
    if (!saved.ok) return saved;
    if (saved.text) after(() => tellCustomer(id, saved.key, saved.text));
    return { ok: true };
  });
  if (!result.ok) return result;
  const details = await getTicket(id, null);
  return details ? { ok: true, ticket: details } : GONE;
}
