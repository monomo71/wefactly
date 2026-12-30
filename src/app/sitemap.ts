import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { appUrl } from "@/lib/mail/account";
import { listFindablePages } from "@/lib/website/addresses";
import { isSiteEnabled } from "@/lib/website/store";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  if (!(await isSiteEnabled())) return [];
  return (await listFindablePages()).map(({ path, changedAt }) => ({ url: `${appUrl()}/${path}`, lastModified: changedAt }));
}
