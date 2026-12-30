import type { Metadata } from "next";

import { countAudiences, isLimitedToAdmins, listMailings } from "@/lib/newsletter-mailings";
import { listNewsletters } from "@/lib/newsletter-store";
import { today } from "@/lib/dates";
import { requirePlatformAdmin } from "@/lib/session";

import { NewslettersView } from "./newsletters-view";

export const metadata: Metadata = { title: "Nieuwsbrieven" };

export default async function WebsiteNewslettersPage() {
  await requirePlatformAdmin();
  const [newsletters, mailings, audiences] = await Promise.all([listNewsletters(), listMailings(), countAudiences()]);
  // De lijst begint met de nieuwste, dus de eerste die past is de laatste keer.
  const lastSent = (id: string) => mailings.find((row) => row.newsletterId === id && row.startedLabel)?.startedLabel ?? "";
  return <NewslettersView newsletters={newsletters.map((row) => ({ ...row, lastSent: lastSent(row.id) }))} audiences={audiences} today={today()} isLimited={isLimitedToAdmins()} />;
}
