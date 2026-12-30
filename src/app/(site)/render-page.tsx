import type { Metadata } from "next";

import { SitePageView } from "@/components/site/site-page";
import { appUrl } from "@/lib/mail/account";
import { articleInfo, searchLibrary } from "@/lib/website/library";
import { ARTICLES_SLUG, fillIn, type PageKind, pathOf } from "@/lib/website/shared";
import { getFrame, getPublishedPage, getSiteData } from "@/lib/website/store";

type Kind = Exclude<PageKind, "frame">;

/** Titel en omschrijving voor zoekmachines en bij delen. */
export async function pageMetadata(slug: string, kind: Kind = "page"): Promise<Metadata> {
  const page = await getPublishedPage(slug, kind);
  if (!page) return {};
  const data = await getSiteData();
  const title = fillIn(page.seoTitle, data) || `${page.title} | weFactly`;
  const description = fillIn(page.seoDescription || page.summary, data) || undefined;
  const url = `${appUrl()}/${pathOf(kind, slug)}`;
  const images = page.cover ? [{ url: `${appUrl()}/api/website/${page.cover.id}`, width: page.cover.width, height: page.cover.height, alt: page.cover.alt }] : undefined;
  return { title: { absolute: title }, description, alternates: { canonical: url }, openGraph: { title, description, url, images, siteName: "weFactly", locale: "nl_NL", type: kind === "page" ? "website" : "article" }, robots: page.isHidden ? { index: false } : undefined };
}

/** De gepubliceerde pagina op dit adres, of null. */
export async function renderPage(slug: string, kind: Kind = "page", query?: string | string[]) {
  const page = await getPublishedPage(slug, kind);
  if (!page) return null;
  const [frame, base] = await Promise.all([getFrame(), getSiteData()]);
  const found = kind === "page" && slug === ARTICLES_SLUG && typeof query === "string" ? await searchLibrary(query, base.publishedSlugs) : null;
  const search = found && { ...found, results: found.results.map((item) => ({ ...item, title: fillIn(item.title, base), summary: fillIn(item.summary, base) })) };
  return <SitePageView content={page.content} frame={frame} data={{ ...base, search }} isHome={kind === "page" && slug === ""} article={articleInfo({ ...page, title: fillIn(page.title, base), summary: fillIn(page.summary, base) })} />;
}
