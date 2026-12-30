import type { Metadata } from "next";

import { isNewsletterEnabled, listSubscribers } from "@/lib/newsletter";
import { requirePlatformAdmin } from "@/lib/session";

import { NewsletterView } from "./newsletter-view";

export const metadata: Metadata = { title: "Aanmeldingen" };

export default async function WebsiteNewsletterPage() {
  await requirePlatformAdmin();
  const [isEnabled, subscribers] = await Promise.all([isNewsletterEnabled(), listSubscribers()]);
  return <NewsletterView isEnabled={isEnabled} subscribers={subscribers} />;
}
