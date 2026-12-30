import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requirePlatformAdmin } from "@/lib/session";
import { articleInfo } from "@/lib/website/library";
import { pathOf } from "@/lib/website/shared";
import { getSiteData, getSitePage, listSitePages } from "@/lib/website/store";

import { Editor } from "./editor";

export const metadata: Metadata = { title: "Website bewerken" };

export default async function EditorPage({ params }: { params: Promise<{ pageId: string }> }) {
  await requirePlatformAdmin();
  const page = await getSitePage((await params).pageId);
  if (!page) notFound();
  const [data, pages] = await Promise.all([getSiteData(), listSitePages("page", "article", "post")]);
  return (
    <Editor
      page={{ id: page.id, kind: page.kind, title: page.title, path: pathOf(page.kind, page.slug), revision: page.revision, isPublished: page.published !== null, content: page.draft }}
      // In de editor staat de nieuwsbrief er altijd, anders is het blok niet aan te klikken.
      data={{ ...data, hasNewsletter: true }}
      article={articleInfo(page)}
      paths={pages.map((item) => `/${item.path}`)}
    />
  );
}
