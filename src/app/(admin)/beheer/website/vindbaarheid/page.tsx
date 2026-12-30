import type { Metadata } from "next";

import { requirePlatformAdmin } from "@/lib/session";
import { countMissingAlt } from "@/lib/website/addresses";
import { listCategories } from "@/lib/website/library";
import { findIssues } from "@/lib/website/search-result";
import { ensureWebsite, getSiteInfo, listSitePages } from "@/lib/website/store";

import { FindabilityView } from "./findability-view";

export const metadata: Metadata = { title: "Controle" };

export default async function WebsiteFindabilityPage() {
  await requirePlatformAdmin();
  await ensureWebsite();
  const [pages, missing, categories, site] = await Promise.all([listSitePages("page", "article", "post"), countMissingAlt(), listCategories("article"), getSiteInfo()]);
  const issues = findIssues(pages.map((page) => ({ ...page, missingAlt: missing.get(page.id) ?? 0 })), site.words);
  // Waar iets te verbeteren valt, staat bovenaan.
  const rows = pages.map((page) => ({ ...page, issues: issues.get(page.id) ?? [] })).toSorted((a, b) => b.issues.length - a.issues.length);
  return <FindabilityView pages={rows} categories={categories} site={site} />;
}
