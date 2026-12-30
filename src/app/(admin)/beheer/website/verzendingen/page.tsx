import type { Metadata } from "next";

import { getPlatformSettings } from "@/lib/mail/account";
import { getDailyMax, isLimitedToAdmins, listMailings } from "@/lib/newsletter-mailings";
import { requirePlatformAdmin } from "@/lib/session";

import { MailingsView } from "./mailings-view";

export const metadata: Metadata = { title: "Verzendingen" };

export default async function MailingsPage() {
  await requirePlatformAdmin();
  const [mailings, dailyMax, { automationPausedAt }] = await Promise.all([listMailings(), getDailyMax(), getPlatformSettings()]);
  return <MailingsView mailings={mailings} dailyMax={dailyMax} isLimited={isLimitedToAdmins()} isHeld={automationPausedAt !== null} />;
}
