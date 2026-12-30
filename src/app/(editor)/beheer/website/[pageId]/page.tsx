import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requirePlatformAdmin } from "@/lib/session";
import { getSiteData, getSitePage, listSitePages } from "@/lib/website/store";

import { Editor } from "./editor";

export const metadata: Metadata = { title: "Website bewerken" };

export default async function EditorPage({ params }: { params: Promise<{ pageId: string }> }) {
  await requirePlatformAdmin();
  const page = await getSitePage((await params).pageId);
  if (!page) notFound();
  const [data, pages] = await Promise.all([getSiteData(), listSitePages()]);
  return (
    <Editor
      page={{ id: page.id, kind: page.kind, title: page.title, slug: page.slug, revision: page.revision, isPublished: page.published !== null, content: page.draft }}
      data={data}
      paths={pages.filter((item) => item.kind === "page").map((item) => `/${item.slug}`)}
    />
  );
}
