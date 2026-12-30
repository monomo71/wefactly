import type { Metadata } from "next";

import { requirePlatformAdmin } from "@/lib/session";
import { listRedirects } from "@/lib/website/addresses";

import { RedirectsView } from "./redirects-view";

export const metadata: Metadata = { title: "Oude adressen" };

export default async function WebsiteRedirectsPage() {
  await requirePlatformAdmin();
  return <RedirectsView redirects={await listRedirects()} />;
}
