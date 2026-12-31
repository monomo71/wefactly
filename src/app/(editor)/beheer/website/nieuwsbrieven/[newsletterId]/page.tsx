import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getNewsletter } from "@/lib/newsletter-store";
import { requirePlatformAdmin } from "@/lib/session";
import { getSiteData, listSitePages } from "@/lib/website/store";

import { NewsletterEditor } from "./newsletter-editor";

export const metadata: Metadata = { title: "Nieuwsbrief bewerken" };

export default async function NewsletterEditorPage({ params }: { params: Promise<{ newsletterId: string }> }) {
  const { user } = await requirePlatformAdmin();
  const newsletter = await getNewsletter((await params).newsletterId);
  if (!newsletter) notFound();
  const [data, pages] = await Promise.all([getSiteData(), listSitePages("page", "article", "post")]);
  const { yearPrice, freeLimit, year, company } = data;
  return (
    <NewsletterEditor
      newsletter={{ id: newsletter.id, revision: newsletter.revision, content: newsletter.content }}
      words={{ yearPrice, freeLimit, year, company }}
      posts={data.posts.filter((post) => data.publishedSlugs.includes(`blog/${post.slug}`))}
      paths={pages.map((page) => `/${page.path}`)}
      email={user.email}
    />
  );
}
