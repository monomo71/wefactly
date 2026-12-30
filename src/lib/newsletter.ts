import "server-only";

import { randomBytes } from "node:crypto";
import { and, count, desc, eq, gt, isNull, lt, or } from "drizzle-orm";

import { db } from "@/db";
import { newsletterEvent, newsletterSubscriber, siteSettings } from "@/db/schema";
import { formatMoment } from "@/lib/dates";
import { appUrl, getMailAccount } from "@/lib/mail/account";
import { sendNewsletterConfirmMail } from "@/lib/mail/platform";
import { CONSENT_TEXT } from "@/lib/newsletter-rules";

/**
 * Aanmelden en afmelden voor de nieuwsbrief. Niemand krijgt hem zonder zelf ja te zeggen, ook een klant niet.
 * Wie zich op de website aanmeldt, bevestigt dat via een link in de mail.
 */

const DAY = 24 * 60 * 60 * 1000;
/** Zolang werkt de link om te bevestigen. Daarna verdwijnt de aanmelding. */
const CONFIRM_DAYS = 7;
const MAX_MAILS_PER_DAY = 3;
/** De ACM vraagt dat je toestemming tot 5 jaar na de laatste mail kunt bewijzen. */
const PROOF_DAYS = 5 * 365 + 2;

export const isNewsletterEnabled = async () => (await db.select({ isEnabled: siteSettings.newsletterEnabled }).from(siteSettings))[0]?.isEnabled ?? false;
export const setNewsletterEnabled = (newsletterEnabled: boolean) => db.insert(siteSettings).values({ id: 1, newsletterEnabled }).onConflictDoUpdate({ target: siteSettings.id, set: { newsletterEnabled } });
/** Zonder mailserver kan niemand bevestigen. */
export const isNewsletterOpen = async () => (await isNewsletterEnabled()) && (await getMailAccount(null)) !== null;

const normalize = (email: string) => email.trim().toLowerCase();
const find = async (email: string) => (await db.select().from(newsletterSubscriber).where(eq(newsletterSubscriber.email, normalize(email))))[0] ?? null;

async function findOrCreate(email: string) {
  await db.insert(newsletterSubscriber).values({ email: normalize(email), token: randomBytes(32).toString("base64url") }).onConflictDoNothing();
  return (await find(email))!;
}

/** Vraagt om bevestiging per mail. Doet niets als iemand al is aangemeld of vandaag al genoeg mails kreeg. */
export async function requestSubscription(email: string, source: string) {
  const subscriber = await findOrCreate(email);
  if (subscriber.status === "active") return;
  const [{ total }] = await db
    .select({ total: count() })
    .from(newsletterEvent)
    .where(and(eq(newsletterEvent.subscriberId, subscriber.id), eq(newsletterEvent.kind, "requested"), gt(newsletterEvent.createdAt, new Date(Date.now() - DAY))));
  if (total >= MAX_MAILS_PER_DAY) return;
  await db.transaction(async (tx) => {
    await tx.update(newsletterSubscriber).set({ requestedAt: new Date() }).where(eq(newsletterSubscriber.id, subscriber.id));
    await tx.insert(newsletterEvent).values({ subscriberId: subscriber.id, kind: "requested", source, consentText: CONSENT_TEXT });
  });
  await sendNewsletterConfirmMail(subscriber.email, `${appUrl()}/nieuwsbrief/bevestigen/${subscriber.token}`);
}

async function activate(id: string, source: string, consentText: string) {
  await db.transaction(async (tx) => {
    await tx.update(newsletterSubscriber).set({ status: "active", requestedAt: null, changedAt: new Date() }).where(eq(newsletterSubscriber.id, id));
    await tx.insert(newsletterEvent).values({ subscriberId: id, kind: "confirmed", source, consentText });
  });
}

/** Voor een klant die is ingelogd met een bevestigd adres. Die hoeft niet nog eens te bevestigen. */
export async function subscribeDirectly(email: string) {
  const subscriber = await findOrCreate(email);
  if (subscriber.status !== "active") await activate(subscriber.id, "Instellingen", CONSENT_TEXT);
}

const byToken = async (token: string) => (await db.select().from(newsletterSubscriber).where(eq(newsletterSubscriber.token, token)))[0] ?? null;
const canConfirm = (subscriber: { requestedAt: Date | null }) => subscriber.requestedAt !== null && subscriber.requestedAt.getTime() > Date.now() - CONFIRM_DAYS * DAY;

/** Voor de pagina achter een link uit de mail. */
export async function getSubscription(token: string) {
  const subscriber = await byToken(token);
  return subscriber && { email: subscriber.email, isActive: subscriber.status === "active", canConfirm: canConfirm(subscriber), token: subscriber.token };
}

export async function confirmSubscription(token: string) {
  const subscriber = await byToken(token);
  if (!subscriber) return false;
  if (subscriber.status === "active") return true;
  if (!canConfirm(subscriber)) return false;
  await activate(subscriber.id, "Link in de mail", "");
  return true;
}

async function deactivate(subscriber: { id: string; status: string }, source: string) {
  if (subscriber.status === "unsubscribed") return;
  await db.transaction(async (tx) => {
    await tx.update(newsletterSubscriber).set({ status: "unsubscribed", requestedAt: null, changedAt: new Date() }).where(eq(newsletterSubscriber.id, subscriber.id));
    await tx.insert(newsletterEvent).values({ subscriberId: subscriber.id, kind: "unsubscribed", source });
  });
}

/** Afmelden lukt altijd, ook twee keer en ook als de nieuwsbrief uit staat. */
export async function unsubscribeByToken(token: string, source = "Link in de mail") {
  const subscriber = await byToken(token);
  if (!subscriber) return false;
  await deactivate(subscriber, source);
  return true;
}

export async function unsubscribeByEmail(email: string) {
  const subscriber = await find(email);
  if (subscriber) await deactivate(subscriber, "Instellingen");
}

export async function unsubscribeById(id: string) {
  const [subscriber] = await db.select().from(newsletterSubscriber).where(eq(newsletterSubscriber.id, id));
  if (subscriber) await deactivate(subscriber, "Beheer");
  return subscriber !== undefined;
}

export const getStatus = async (email: string) => {
  const subscriber = await find(email);
  return subscriber?.status === "active" ? "active" : subscriber && canConfirm(subscriber) ? "waiting" : "none";
};

export async function listSubscribers() {
  const rows = await db.select({ id: newsletterSubscriber.id, email: newsletterSubscriber.email, status: newsletterSubscriber.status, changedAt: newsletterSubscriber.changedAt }).from(newsletterSubscriber).orderBy(desc(newsletterSubscriber.changedAt));
  return rows.map(({ changedAt, ...row }) => ({ ...row, since: changedAt.getTime(), sinceLabel: formatMoment(changedAt) }));
}
export type SubscriberRow = Awaited<ReturnType<typeof listSubscribers>>[number];

export async function listEvents(subscriberId: string) {
  const rows = await db.select().from(newsletterEvent).where(eq(newsletterEvent.subscriberId, subscriberId)).orderBy(desc(newsletterEvent.createdAt));
  return rows.map(({ id, kind, source, consentText, createdAt }) => ({ id, kind, source, consentText, label: formatMoment(createdAt) }));
}

/** Haalt weg wat niet meer nodig is: aanmeldingen die nooit zijn bevestigd, en bewijs dat oud genoeg is. */
export async function cleanSubscribers() {
  await db.delete(newsletterSubscriber).where(
    or(
      and(eq(newsletterSubscriber.status, "pending"), or(isNull(newsletterSubscriber.requestedAt), lt(newsletterSubscriber.requestedAt, new Date(Date.now() - CONFIRM_DAYS * DAY))), lt(newsletterSubscriber.createdAt, new Date(Date.now() - DAY))),
      and(eq(newsletterSubscriber.status, "unsubscribed"), lt(newsletterSubscriber.changedAt, new Date(Date.now() - PROOF_DAYS * DAY))),
    ),
  );
}
