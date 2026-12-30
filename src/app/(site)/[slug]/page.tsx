import { notFound } from "next/navigation";
import { connection } from "next/server";

import { pageMetadata, renderPage } from "../render-page";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  await connection();
  return pageMetadata((await params).slug);
}

export default async function SitePage({ params }: Props) {
  await connection();
  return (await renderPage((await params).slug)) ?? notFound();
}
