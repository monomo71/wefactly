import "server-only";

import { cache } from "react";
import { eq, isNull } from "drizzle-orm";

import { db } from "@/db";
import { mailAccount, platformSettings } from "@/db/schema";

/** Null staat voor weFactly zelf. */
export type MailOwner = string | null;
export type MailAccount = typeof mailAccount.$inferSelect;

export const ofOwner = (owner: MailOwner) => (owner === null ? isNull(mailAccount.organizationId) : eq(mailAccount.organizationId, owner));
export const secretContext = (owner: MailOwner) => `mail:${owner ?? "platform"}`;
export const appUrl = () => (process.env.BETTER_AUTH_URL ?? "http://localhost:3200").replace(/\/+$/, "");

/** Of anderen deze weFactly kunnen openen. Op je eigen computer werken links in een mail alleen voor jezelf. */
export const isOnline = () => !/^(localhost|127\.|\[?::1|.*\.local$)/.test(new URL(appUrl()).hostname);

export const getMailAccount = cache(async (owner: MailOwner): Promise<MailAccount | null> => {
  const [account] = await db.select().from(mailAccount).where(ofOwner(owner));
  return account ?? null;
});

export const getPlatformSettings = cache(async () => {
  const [row] = await db.select().from(platformSettings);
  return row ?? { requireVerification: true, microsoftClientId: "", microsoftSecret: "", microsoftTenant: "common", automationPausedAt: null, inactiveMonths: 12, inactiveResponseDays: 30, updatedAt: null };
});

export async function savePlatformSettings(values: Partial<typeof platformSettings.$inferInsert>) {
  await db.insert(platformSettings).values({ ...values, id: 1 }).onConflictDoUpdate({ target: platformSettings.id, set: values });
}

/** Nieuwe gebruikers moeten hun adres bevestigen zodra weFactly zelf kan mailen. */
export async function isVerificationRequired() {
  const [account, settings] = await Promise.all([getMailAccount(null), getPlatformSettings()]);
  return account !== null && settings.requireVerification;
}

export async function storeMailAccount(values: Omit<typeof mailAccount.$inferInsert, "id" | "updatedAt">) {
  await db.insert(mailAccount).values(values).onConflictDoUpdate({ target: mailAccount.organizationId, set: { ...values, updatedAt: new Date() } });
}

/** Wat de instellingenpagina mag weten: alles behalve het geheim. */
export function toMailAccountView(account: MailAccount | null) {
  if (!account) return null;
  const { provider, fromName, fromEmail, host, port, security, username, copyToSelf, updatedAt } = account;
  return { provider, fromName, fromEmail, host, port, security, username, copyToSelf, updatedAt: updatedAt.getTime() };
}
export type MailAccountView = NonNullable<ReturnType<typeof toMailAccountView>>;
