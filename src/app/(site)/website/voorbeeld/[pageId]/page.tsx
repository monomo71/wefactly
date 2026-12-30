import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SitePageView } from "@/components/site/site-page";
import { requirePlatformAdmin } from "@/lib/session";
import { frameTemplate } from "@/lib/website/defaults";
import { articleInfo } from "@/lib/website/library";
import { getFrame, getSiteData, getSitePage } from "@/lib/website/store";

export const metadata: Metadata = { title: "Voorbeeld", robots: { index: false } };

/** Het concept zoals een bezoeker het zou zien. Alleen voor de beheerder. */
export default async function PreviewPage({ params }: { params: Promise<{ pageId: string }> }) {
  await requirePlatformAdmin();
  const page = await getSitePage((await params).pageId);
  if (!page) notFound();
  const [frame, data] = await Promise.all([page.kind === "frame" ? page.draft : getFrame(true), getSiteData()]);
  // Bij het menu en de onderkant is er geen pagina ertussen.
  const content = page.kind === "frame" ? { ...frameTemplate, content: [] } : page.draft;
  return <SitePageView content={content} frame={frame} data={data} isHome={page.kind === "page" && page.slug === ""} hideMissing={false} article={articleInfo(page)} />;
}
