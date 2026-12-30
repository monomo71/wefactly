import "server-only";

import { cache } from "react";
import { and, eq, isNull } from "drizzle-orm";

import { db } from "@/db";
import { mailAccount, platformSettings } from "@/db/schema";

/** Null staat voor weFactly zelf, NEWSLETTER voor het aparte verzendadres van de nieuwsbrief. Anders is het een organisatie. */
export type MailOwner = string | null;
export const NEWSLETTER = "#nieuwsbrief";
const toKey = (owner: MailOwner) => ({ organizationId: owner === NEWSLETTER ? null : owner, purpose: owner === NEWSLETTER ? ("newsletter" as const) : ("main" as const) });
export type MailAccount = typeof mailAccount.$inferSelect;

export const ownerOf = ({ organizationId, purpose }: Pick<MailAccount, "organizationId" | "purpose">): MailOwner => (purpose === "newsletter" ? NEWSLETTER : organizationId);
export function ofOwner(owner: MailOwner) {
  const { organizationId, purpose } = toKey(owner);
  return and(organizationId === null ? isNull(mailAccount.organizationId) : eq(mailAccount.organizationId, organizationId), eq(mailAccount.purpose, purpose));
}
export const secretContext = (owner: MailOwner) => `mail:${owner ?? "platform"}`;
export const appUrl = () => (process.env.BETTER_AUTH_URL ?? "http://localhost:3200").replace(/\/+$/, "");

/** Of anderen deze weFactly kunnen openen. Op je eigen computer werken links in een mail alleen voor jezelf. */
export const isOnline = () => !/^(localhost|127\.|\[?::1|.*\.local$)/.test(new URL(appUrl()).hostname);

export const getMailAccount = cache(async (owner: MailOwner): Promise<MailAccount | null> => {
  const [account] = await db.select().from(mailAccount).where(ofOwner(owner));
  return account ?? null;
});

/** Het aparte verzendadres, of anders het gewone postvak van weFactly. */
export const getNewsletterAccount = async () => (await getMailAccount(NEWSLETTER)) ?? (await getMailAccount(null));

export const getPlatformSettings = cache(async () => {
  const [row] = await db.select().from(platformSettings);
  return row ?? { requireVerification: true, registrationOpen: true, microsoftClientId: "", microsoftSecret: "", microsoftTenant: "common", automationPausedAt: null, inactiveMonths: 12, inactiveResponseDays: 30, updatedAt: null };
});

export async function savePlatformSettings(values: Partial<typeof platformSettings.$inferInsert>) {
  await db.insert(platformSettings).values({ ...values, id: 1 }).onConflictDoUpdate({ target: platformSettings.id, set: values });
}

/** Nieuwe gebruikers moeten hun adres bevestigen zodra weFactly zelf kan mailen. */
export async function isVerificationRequired() {
  const [account, settings] = await Promise.all([getMailAccount(null), getPlatformSettings()]);
  return account !== null && settings.requireVerification;
}

export async function storeMailAccount(owner: MailOwner, input: Omit<typeof mailAccount.$inferInsert, "id" | "updatedAt" | "organizationId" | "purpose">) {
  const values = { ...input, ...toKey(owner) };
  await db.insert(mailAccount).values(values).onConflictDoUpdate({ target: [mailAccount.organizationId, mailAccount.purpose], set: { ...values, updatedAt: new Date() } });
}

/** Wat de instellingenpagina mag weten: alles behalve het geheim. */
export function toMailAccountView(account: MailAccount | null) {
  if (!account) return null;
  const { provider, fromName, fromEmail, host, port, security, username, copyToSelf, replyTo, updatedAt } = account;
  return { provider, fromName, fromEmail, host, port, security, username, copyToSelf, replyTo, updatedAt: updatedAt.getTime() };
}
export type MailAccountView = NonNullable<ReturnType<typeof toMailAccountView>>;
