import type { Metadata } from "next";

import { getExportYears } from "@/lib/export/data";
import { listExports } from "@/lib/export/service";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";

import { AdministrationView } from "./administration-view";

export const metadata: Metadata = { title: "Back-up" };

export default async function AdministrationPage() {
  const { organization } = await requireOrganization();
  const canDownload = canManageOrganization(organization.role);
  const [years, exports] = canDownload ? await Promise.all([getExportYears(organization.id), listExports(organization.id)]) : [[], []];
  // Het bedrijf ziet dat het de beheerder van weFactly was, niet wie precies.
  return <AdministrationView years={years} exports={exports.map((row) => (row.byPlatform ? { ...row, createdByName: "Beheer van weFactly" } : row))} canDownload={canDownload} />;
}
