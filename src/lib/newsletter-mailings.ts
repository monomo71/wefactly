import "server-only";

import { and, count, desc, eq, exists, gt, inArray, isNull, lt, lte, ne, notExists, or, type SQL, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { newsletterDelivery, newsletterMailing, newsletterSubscriber, siteSettings, user } from "@/db/schema";
import { formatMoment } from "@/lib/dates";
import { getMailAccount, getNewsletterAccount, getPlatformSettings, isOnline, NEWSLETTER } from "@/lib/mail/account";
import { MailError } from "@/lib/mail/mail-error";
import { prepareMailing, renderMailing } from "@/lib/newsletter-mail";
import type { Audience } from "@/lib/newsletter-rules";
import type { SiteContent } from "@/lib/website/shared";

/** Nieuwsbrieven versturen aan iedereen die zich heeft aangemeld. Draait vanuit instrumentation.ts. */

/** Per ronde, elke 15 seconden. Een gewoon postvak mag 20 per minuut; Microsoft staat er 30 toe. */
const PER_ROUND = 5;
/** Via een eigen verzendadres bij een verzendpartij kan het sneller: 100 per minuut. */
const PER_ROUND_FAST = 25;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const RETRY_AFTER = 10 * MINUTE;
const MAX_PROBLEMS = 5;
/** Zoveel geweigerde adressen op rij wijst op een probleem met de afzender of de mail zelf. */
const MAX_REFUSED = 10;

/** Op je eigen computer gaat een mailing alleen naar de beheerder, want de afmeldlink werkt dan bij niemand anders. */
export const isLimitedToAdmins = () => !isOnline() && process.env.MAILING_ALLOW_LOCAL !== "true";

function inAudience(audience: Audience): SQL | undefined {
  const account = (...extra: SQL[]) => db.select({ id: user.id }).from(user).where(and(eq(sql`lower(${user.email})`, newsletterSubscriber.email), ...extra));
  return and(
    eq(newsletterSubscriber.status, "active"),
    audience === "customers" ? exists(account()) : audience === "others" ? notExists(account()) : undefined,
    isLimitedToAdmins() ? exists(account(eq(user.role, "admin"))) : undefined,
  );
}

export async function countAudiences(): Promise<Record<Audience, number>> {
  const total = async (audience: Audience) => (await db.select({ total: count() }).from(newsletterSubscriber).where(inAudience(audience)))[0].total;
  const [all, customers, others] = await Promise.all([total("all"), total("customers"), total("others")]);
  return { all, customers, others };
}

export const getDailyMax = async () => (await db.select({ max: siteSettings.newsletterDailyMax }).from(siteSettings))[0]?.max ?? 400;
export const setDailyMax = (newsletterDailyMax: number) => db.insert(siteSettings).values({ id: 1, newsletterDailyMax }).onConflictDoUpdate({ target: siteSettings.id, set: { newsletterDailyMax } });

/** Zet een nieuwsbrief klaar. `moment` is Nederlandse tijd, zoals "2027-01-04 09:00", of leeg voor meteen. */
export async function planMailing(newsletterId: string, content: SiteContent, audience: Audience, moment: string, createdByName: string) {
  const rendered = await renderMailing(content);
  await db.insert(newsletterMailing).values({
    newsletterId,
    subject: rendered.subject,
    rendered,
    audience,
    createdByName,
    sendAt: moment ? sql`${moment}::timestamp at time zone 'Europe/Amsterdam'` : new Date(),
  });
}

export async function listMailings() {
  const [rows, totals] = await Promise.all([
    db
      .select({
        id: newsletterMailing.id,
        newsletterId: newsletterMailing.newsletterId,
        subject: newsletterMailing.subject,
        audience: newsletterMailing.audience,
        status: newsletterMailing.status,
        note: newsletterMailing.note,
        createdByName: newsletterMailing.createdByName,
        sendAt: newsletterMailing.sendAt,
        startedAt: newsletterMailing.startedAt,
        finishedAt: newsletterMailing.finishedAt,
      })
      .from(newsletterMailing)
      .orderBy(desc(newsletterMailing.sendAt)),
    db.select({ mailingId: newsletterDelivery.mailingId, status: newsletterDelivery.status, total: count() }).from(newsletterDelivery).groupBy(newsletterDelivery.mailingId, newsletterDelivery.status),
  ]);
  const totalsOf = Map.groupBy(totals, (item) => item.mailingId);
  return rows.map(({ sendAt, startedAt, finishedAt, ...row }) => {
    const counts = { queued: 0, sending: 0, sent: 0, failed: 0, skipped: 0 };
    for (const { status, total } of totalsOf.get(row.id) ?? []) counts[status] = total;
    return { ...row, counts, sendAt: sendAt.getTime(), sendLabel: formatMoment(sendAt), startedLabel: startedAt && formatMoment(startedAt), finishedLabel: finishedAt && formatMoment(finishedAt) };
  });
}
export type MailingRow = Awaited<ReturnType<typeof listMailings>>[number];

/** Wie de mail niet kreeg, met de reden. */
export async function listProblems(mailingId: string) {
  if (!z.uuid().safeParse(mailingId).success) return [];
  return db
    .select({ id: newsletterDelivery.id, email: newsletterSubscriber.email, note: newsletterDelivery.note })
    .from(newsletterDelivery)
    .innerJoin(newsletterSubscriber, eq(newsletterSubscriber.id, newsletterDelivery.subscriberId))
    .where(and(eq(newsletterDelivery.mailingId, mailingId), inArray(newsletterDelivery.status, ["failed", "skipped"])))
    .orderBy(newsletterSubscriber.email)
    .limit(200);
}

export async function getRendered(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  return (await db.select({ rendered: newsletterMailing.rendered }).from(newsletterMailing).where(eq(newsletterMailing.id, id)))[0]?.rendered ?? null;
}

type Status = MailingRow["status"];
const change = async (id: string, from: Status[], values: Partial<typeof newsletterMailing.$inferInsert>) =>
  (await db.update(newsletterMailing).set(values).where(and(eq(newsletterMailing.id, id), inArray(newsletterMailing.status, from))).returning({ id: newsletterMailing.id })).length > 0;

export const pauseMailing = (id: string) => change(id, ["scheduled", "sending"], { status: "paused", note: "" });
export const stopMailing = (id: string) => change(id, ["scheduled", "sending", "paused"], { status: "stopped", note: "", finishedAt: new Date() });
/** Was hij nog niet begonnen, dan wacht hij weer op het gekozen moment. */
export async function resumeMailing(id: string) {
  const values = { note: "", problems: 0, retryAt: null };
  const [row] = await db.select({ startedAt: newsletterMailing.startedAt }).from(newsletterMailing).where(eq(newsletterMailing.id, id));
  return change(id, ["paused"], { ...values, status: row?.startedAt ? "sending" : "scheduled" });
}

/** Legt vast wie de mail krijgt. Wie zich daarna aanmeldt, krijgt de volgende. */
async function startDue() {
  const due = await db.select({ id: newsletterMailing.id }).from(newsletterMailing).where(and(eq(newsletterMailing.status, "scheduled"), lte(newsletterMailing.sendAt, new Date())));
  for (const { id } of due) {
    await db.transaction(async (tx) => {
      const [started] = await tx.update(newsletterMailing).set({ status: "sending", startedAt: new Date() }).where(and(eq(newsletterMailing.id, id), eq(newsletterMailing.status, "scheduled"))).returning();
      if (!started) return;
      const people = await tx.select({ id: newsletterSubscriber.id }).from(newsletterSubscriber).where(inAudience(started.audience));
      for (let index = 0; index < people.length; index += 1000) {
        await tx.insert(newsletterDelivery).values(people.slice(index, index + 1000).map((person) => ({ mailingId: id, subscriberId: person.id }))).onConflictDoNothing();
      }
    });
  }
}

/** Pakt de volgende ontvanger, zolang de mailing nog loopt en diegene nog is aangemeld. */
async function claimNext(mailingId: string) {
  return db.transaction(async (tx) => {
    const [next] = await tx
      .select({ id: newsletterDelivery.id, email: newsletterSubscriber.email, token: newsletterSubscriber.token })
      .from(newsletterDelivery)
      .innerJoin(newsletterMailing, eq(newsletterMailing.id, newsletterDelivery.mailingId))
      .innerJoin(newsletterSubscriber, eq(newsletterSubscriber.id, newsletterDelivery.subscriberId))
      .where(and(eq(newsletterDelivery.mailingId, mailingId), eq(newsletterDelivery.status, "queued"), eq(newsletterMailing.status, "sending"), eq(newsletterSubscriber.status, "active")))
      .orderBy(newsletterDelivery.id)
      .limit(1)
      .for("update", { of: newsletterDelivery, skipLocked: true });
    if (next) await tx.update(newsletterDelivery).set({ status: "sending", changedAt: new Date() }).where(eq(newsletterDelivery.id, next.id));
    return next ?? null;
  });
}

const settle = (id: string, status: "queued" | "sent" | "failed", note = "") => db.update(newsletterDelivery).set({ status, note, changedAt: new Date() }).where(eq(newsletterDelivery.id, id));

/** Verstuurt een groepje. Geeft terug hoeveel er weg zijn. */
async function sendSome(mailing: typeof newsletterMailing.$inferSelect, limit: number) {
  const { id } = mailing;
  const notSubscribed = db.select({ id: newsletterSubscriber.id }).from(newsletterSubscriber).where(and(eq(newsletterSubscriber.id, newsletterDelivery.subscriberId), ne(newsletterSubscriber.status, "active")));
  await db.update(newsletterDelivery).set({ status: "skipped", note: "Heeft zich afgemeld voordat de mail wegging.", changedAt: new Date() }).where(and(eq(newsletterDelivery.mailingId, id), eq(newsletterDelivery.status, "queued"), exists(notSubscribed)));

  const send = await prepareMailing(mailing.rendered);
  let used = 0;
  while (used < limit) {
    const next = await claimNext(id);
    if (!next) break;
    used += 1;
    try {
      await send(next.email, next.token);
      await settle(next.id, "sent");
      if (mailing.problems > 0) {
        mailing.problems = 0;
        await db.update(newsletterMailing).set({ problems: 0, note: "", retryAt: null }).where(eq(newsletterMailing.id, id));
      }
    } catch (error) {
      if (!(error instanceof MailError)) {
        await settle(next.id, "failed", "Er ging iets mis bij het versturen.");
        throw error;
      }
      const { problem, message } = error;
      if (problem === "recipient") {
        await settle(next.id, "failed", message);
        mailing.problems += 1;
        if (mailing.problems >= MAX_REFUSED) {
          await change(id, ["sending"], { status: "paused", problems: mailing.problems, note: `${mailing.problems} adressen op rij zijn geweigerd. ${message}` });
          return used;
        }
        await db.update(newsletterMailing).set({ problems: mailing.problems }).where(eq(newsletterMailing.id, id));
        continue;
      }
      // Alleen als zeker is dat de mail niet weg is, krijgt deze persoon hem later alsnog.
      if (problem === "unknown") await settle(next.id, "failed", `Onzeker of de mail is aangekomen. ${message}`);
      else await settle(next.id, "queued");
      const problems = mailing.problems + 1;
      if (problem === "account" || problems >= MAX_PROBLEMS) await change(id, ["sending"], { status: "paused", problems, note: message });
      else await change(id, ["sending"], { problems, note: message, retryAt: new Date(Date.now() + RETRY_AFTER) });
      return used;
    }
  }
  const [{ left }] = await db.select({ left: count() }).from(newsletterDelivery).where(and(eq(newsletterDelivery.mailingId, id), inArray(newsletterDelivery.status, ["queued", "sending"])));
  if (left === 0) await change(id, ["sending"], { status: "done", note: "", finishedAt: new Date() });
  return used;
}

export async function runMailings() {
  // Na het terugzetten van een back-up gaat er niets weg tot de beheerder dat weer aanzet.
  if ((await getPlatformSettings()).automationPausedAt) return;
  await startDue();
  // Hier viel de server uit terwijl de mail onderweg was. Liever één mail te weinig dan twee keer dezelfde.
  await db
    .update(newsletterDelivery)
    .set({ status: "failed", note: "Onzeker of de mail is aangekomen. De server stopte tijdens het versturen." })
    .where(and(eq(newsletterDelivery.status, "sending"), lt(newsletterDelivery.changedAt, new Date(Date.now() - RETRY_AFTER))));

  const mailings = await db
    .select()
    .from(newsletterMailing)
    .where(and(eq(newsletterMailing.status, "sending"), or(isNull(newsletterMailing.retryAt), lte(newsletterMailing.retryAt, new Date()))))
    .orderBy(newsletterMailing.sendAt);
  if (mailings.length === 0) return;
  if (!(await getNewsletterAccount())) {
    for (const { id } of mailings) await change(id, ["sending"], { status: "paused", note: "E-mail is niet ingesteld." });
    return;
  }
  const [own, dailyMax, [{ today }]] = await Promise.all([
    getMailAccount(NEWSLETTER),
    getDailyMax(),
    db.select({ today: count() }).from(newsletterDelivery).where(and(inArray(newsletterDelivery.status, ["sent", "sending"]), gt(newsletterDelivery.changedAt, new Date(Date.now() - DAY)))),
  ]);
  let room = Math.min(own?.provider === "other" ? PER_ROUND_FAST : PER_ROUND, dailyMax - today);
  for (const mailing of mailings) {
    // Ook met een vol dagmaximum: zo wordt een mailing zonder ontvangers gewoon afgerond.
    room -= await sendSome(mailing, Math.max(0, room));
  }
}
