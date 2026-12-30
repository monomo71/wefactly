import type { Metadata } from "next";

import { requirePlatformAdmin } from "@/lib/session";
import { listCategories } from "@/lib/website/library";
import { ARTICLES_SLUG } from "@/lib/website/shared";
import { ensureWebsite, getSiteInfo, isPageOnline, listSitePages } from "@/lib/website/store";

import { OverviewNotice } from "../overview-notice";
import { PagesView } from "../pages-view";

export const metadata: Metadata = { title: "Kennisbank" };

export default async function WebsiteKennisbankPage() {
  await requirePlatformAdmin();
  await ensureWebsite();
  const [pages, isOnline, categories] = await Promise.all([listSitePages("article"), isPageOnline(ARTICLES_SLUG), listCategories("article")]);
  return (
    <PagesView kind="article" title="Kennisbank" description="Artikelen met uitleg" pages={pages} site={await getSiteInfo()} categories={categories}>
      {!isOnline && <OverviewNotice name="Kennisbank" />}
    </PagesView>
  );
}
