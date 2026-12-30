import type { Metadata } from "next";

import { requirePlatformAdmin } from "@/lib/session";
import { getTrackers, isPageOnline } from "@/lib/website/store";

import { CookiesForm } from "./cookies-form";

export const metadata: Metadata = { title: "Cookies" };

export default async function WebsiteCookiesPage() {
  await requirePlatformAdmin();
  const [trackers, hasPage] = await Promise.all([getTrackers(), isPageOnline("cookies")]);
  return <CookiesForm key={JSON.stringify(trackers)} trackers={trackers} hasPage={hasPage} />;
}
