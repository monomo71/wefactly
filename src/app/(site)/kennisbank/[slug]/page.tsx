import { notFound } from "next/navigation";
import { connection } from "next/server";

import { pageMetadata, renderPage } from "../../render-page";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  await connection();
  return pageMetadata((await params).slug, "article");
}

export default async function ArticlePage({ params }: Props) {
  await connection();
  return (await renderPage((await params).slug, "article")) ?? notFound();
}
