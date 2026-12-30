"use server";

import { revalidatePath } from "next/cache";

import type { ExportInput, ExportResult } from "@/components/template/export-panel";
import { requestExport } from "@/lib/export/start";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";

/** Mag ook als het bedrijf is gepauzeerd: het blijft de administratie van het bedrijf zelf. */
export async function downloadAdministration(input: ExportInput): Promise<ExportResult> {
  const { user, organization } = await requireOrganization();
  if (!canManageOrganization(organization.role)) return { ok: false, message: "Alleen een eigenaar of beheerder kan de administratie downloaden." };
  const result = await requestExport(organization.id, input, user, false);
  revalidatePath("/instellingen/back-up");
  return result;
}
