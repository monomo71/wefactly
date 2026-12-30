import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getStatus, isNewsletterOpen } from "@/lib/newsletter";
import { requireSession } from "@/lib/session";

import { NewsletterSettings } from "./newsletter-settings";

export const metadata: Metadata = { title: "Nieuwsbrief" };

/** Hoort bij de gebruiker zelf, niet bij het bedrijf. Daarom mag iedereen dit aanpassen. */
export default async function NewsletterSettingsPage() {
  const { user } = await requireSession();
  if (!(await isNewsletterOpen())) redirect("/instellingen/bedrijf");
  const status = await getStatus(user.email);
  return <NewsletterSettings key={status} email={user.email} status={status} />;
}
