import type { Metadata } from "next";

import { requirePlatformAdmin } from "@/lib/session";
import { listCategories } from "@/lib/website/library";
import { ensureWebsite } from "@/lib/website/store";

import { CategoriesView } from "./categories-view";

export const metadata: Metadata = { title: "Rubrieken" };

export default async function WebsiteCategoriesPage() {
  await requirePlatformAdmin();
  await ensureWebsite();
  return <CategoriesView categories={await listCategories()} />;
}
