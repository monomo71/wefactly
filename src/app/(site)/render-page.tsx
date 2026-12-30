import type { Metadata } from "next";

import { fillIn } from "@/components/site/blocks";
import { SitePageView } from "@/components/site/site-page";
import { appUrl } from "@/lib/mail/account";
import { getFrame, getPublishedPage, getSiteData } from "@/lib/website/store";

/** Titel en omschrijving voor zoekmachines en bij delen. */
export async function pageMetadata(slug: string): Promise<Metadata> {
  const page = await getPublishedPage(slug);
  if (!page) return {};
  const data = await getSiteData();
  const title = fillIn(page.seoTitle, data) || `${page.title} | weFactly`;
  const description = fillIn(page.seoDescription, data) || undefined;
  const url = `${appUrl()}/${slug}`;
  return { title: { absolute: title }, description, alternates: { canonical: url }, openGraph: { title, description, url, siteName: "weFactly", locale: "nl_NL", type: "website" }, robots: page.isHidden ? { index: false } : undefined };
}

/** De gepubliceerde pagina op dit adres, of null. */
export async function renderPage(slug: string) {
  const page = await getPublishedPage(slug);
  if (!page) return null;
  const [frame, data] = await Promise.all([getFrame(), getSiteData()]);
  return <SitePageView content={page.content} frame={frame} data={data} isHome={slug === ""} />;
}
