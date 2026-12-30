import { connection } from "next/server";

import { pageMetadata, renderPage, sendOn } from "../../render-page";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  await connection();
  return pageMetadata((await params).slug, "post");
}

export default async function PostPage({ params }: Props) {
  await connection();
  return (await renderPage((await params).slug, "post")) ?? sendOn((await params).slug, "post");
}
