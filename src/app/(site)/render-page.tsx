import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";

import { CookieNotice } from "@/components/site/cookie-notice";
import { SitePageView } from "@/components/site/site-page";
import { StructuredData } from "@/components/site/structured-data";
import { appUrl } from "@/lib/mail/account";
import { findMoved, getSearchSettings } from "@/lib/website/addresses";
import { COOKIE_NAME, inUse, readChoice } from "@/lib/website/cookies";
import { sharePath } from "@/lib/website/findability";
import { articleInfo, searchLibrary } from "@/lib/website/library";
import { searchDescription, searchTitle } from "@/lib/website/search-result";
import { ARTICLES_SLUG, fillIn, type PageKind, pathOf } from "@/lib/website/shared";
import { getFrame, getPublishedPage, getSiteData, getWords } from "@/lib/website/store";

type Kind = Exclude<PageKind, "frame">;

/** Titel, omschrijving en afbeelding voor zoekmachines en bij delen. */
export async function pageMetadata(slug: string, kind: Kind = "page"): Promise<Metadata> {
  const page = await getPublishedPage(slug, kind);
  if (!page) return {};
  const isHome = kind === "page" && slug === "";
  const [words, settings] = await Promise.all([getWords(), isHome ? getSearchSettings() : null]);
  const title = searchTitle(page, words);
  const description = searchDescription(page, words) || undefined;
  const url = `${appUrl()}/${pathOf(kind, slug)}`;
  const images = [{ url: `${appUrl()}${sharePath(page, words)}`, width: 1200, height: 630, alt: page.shareImage?.alt || page.cover?.alt || title }];
  const shared = { title, description, url, images, siteName: "weFactly", locale: "nl_NL" };
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: kind === "page" ? { ...shared, type: "website" } : { ...shared, type: "article", publishedTime: page.postedOn ?? undefined, modifiedTime: page.publishedAt?.toISOString() },
    twitter: { card: "summary_large_image", title, description, images },
    robots: page.isHidden ? { index: false } : { index: true, "max-image-preview": "large" },
    verification: settings ? { google: settings.googleCode || undefined, other: settings.bingCode ? { "msvalidate.01": settings.bingCode } : undefined } : undefined,
  };
}

/** De gepubliceerde pagina op dit adres, of null. */
export async function renderPage(slug: string, kind: Kind = "page", query?: string | string[]) {
  const page = await getPublishedPage(slug, kind);
  if (!page) return null;
  const [frame, base] = await Promise.all([getFrame(), getSiteData()]);
  const found = kind === "page" && slug === ARTICLES_SLUG && typeof query === "string" ? await searchLibrary(query, base.publishedSlugs) : null;
  const search = found && { ...found, results: found.results.map((item) => ({ ...item, title: fillIn(item.title, base), summary: fillIn(item.summary, base) })) };
  return (
    <>
      <StructuredData page={{ ...page, title: fillIn(page.title, base) }} description={searchDescription(page, base)} image={sharePath(page, base)} data={base} siteUrl={appUrl()} />
      {inUse(base.trackers).length > 0 && <div className="site"><CookieNotice config={base.trackers} saved={readChoice((await cookies()).get(COOKIE_NAME)?.value)} hasPage={base.publishedSlugs.includes("cookies")} /></div>}
      <SitePageView content={page.content} frame={frame} data={{ ...base, search }} isHome={kind === "page" && slug === ""} article={articleInfo({ ...page, title: fillIn(page.title, base), summary: fillIn(page.summary, base) })} />
    </>
  );
}

/** Staat hier niets, dan is de pagina misschien verhuisd of zijn er hoofdletters getypt. */
export async function sendOn(slug: string, kind: Kind = "page"): Promise<never> {
  const plain = slug.toLowerCase();
  const moved = plain !== slug && (await getPublishedPage(plain, kind)) ? { kind, slug: plain } : await findMoved(pathOf(kind, plain));
  if (moved && moved.kind !== "frame" && (await getPublishedPage(moved.slug, moved.kind))) permanentRedirect(`/${pathOf(moved.kind, moved.slug)}`);
  notFound();
}
