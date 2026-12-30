import type { Metadata } from "next";

import { requirePlatformAdmin } from "@/lib/session";
import { POSTS_SLUG } from "@/lib/website/shared";
import { ensureWebsite, getSiteInfo, isPageOnline, listSitePages } from "@/lib/website/store";

import { OverviewNotice } from "../overview-notice";
import { PagesView } from "../pages-view";

export const metadata: Metadata = { title: "Blog" };

export default async function WebsiteBlogPage() {
  await requirePlatformAdmin();
  await ensureWebsite();
  const [pages, isOnline] = await Promise.all([listSitePages("post"), isPageOnline(POSTS_SLUG)]);
  return (
    <PagesView kind="post" title="Blog" description="Berichten, het nieuwste bovenaan" pages={pages} site={await getSiteInfo()}>
      {!isOnline && <OverviewNotice name="Blog" />}
    </PagesView>
  );
}
