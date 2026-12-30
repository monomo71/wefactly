import type { Metadata } from "next";

import { requirePlatformAdmin } from "@/lib/session";
import { ensureWebsite, getSiteInfo, isSiteEnabled, listSitePages } from "@/lib/website/store";

import { WebsiteView } from "./website-view";

export const metadata: Metadata = { title: "Website" };

export default async function WebsitePage() {
  await requirePlatformAdmin();
  await ensureWebsite();
  const [isEnabled, pages] = await Promise.all([isSiteEnabled(), listSitePages("page", "frame")]);
  return <WebsiteView isEnabled={isEnabled} site={await getSiteInfo()} pages={pages.filter((page) => page.kind === "page")} frame={pages.find((page) => page.kind === "frame")!} />;
}
