import type { Metadata } from "next";

import { appUrl } from "@/lib/mail/account";
import { requirePlatformAdmin } from "@/lib/session";
import { getSearchSettings } from "@/lib/website/addresses";

import { SearchEnginesForm } from "./search-engines-form";

export const metadata: Metadata = { title: "Zoekmachines" };

export default async function WebsiteSearchEnginesPage() {
  await requirePlatformAdmin();
  const settings = await getSearchSettings();
  return <SearchEnginesForm key={JSON.stringify(settings)} settings={settings} sitemapUrl={`${appUrl()}/sitemap.xml`} />;
}
