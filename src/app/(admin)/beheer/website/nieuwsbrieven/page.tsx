import type { Metadata } from "next";

import { listNewsletters } from "@/lib/newsletter-store";
import { requirePlatformAdmin } from "@/lib/session";

import { NewslettersView } from "./newsletters-view";

export const metadata: Metadata = { title: "Nieuwsbrieven" };

export default async function WebsiteNewslettersPage() {
  await requirePlatformAdmin();
  return <NewslettersView newsletters={await listNewsletters()} />;
}
