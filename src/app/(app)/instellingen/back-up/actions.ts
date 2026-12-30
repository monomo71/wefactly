"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ExportInput, ExportResult } from "@/components/template/export-panel";
import { refused } from "@/lib/access";
import type { ActionResult } from "@/lib/action-result";
import { deleteFailedExport } from "@/lib/export/service";
import { requestExport } from "@/lib/export/start";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";

/** Mag ook als het bedrijf is gepauzeerd of wordt verwijderd: het blijft de administratie van het bedrijf zelf. */
export async function downloadAdministration(input: ExportInput): Promise<ExportResult> {
  const { user, organization } = await requireOrganization({ allowClosing: true });
  // Via Beheer krijgt de eigenaar er bericht van.
  if (organization.visit) return { ok: false, message: "Download de administratie in Beheer, bij het bedrijf zelf." };
  if (!canManageOrganization(organization.role)) return { ok: false, message: "Alleen een eigenaar of beheerder kan de administratie downloaden." };
  const result = await requestExport(organization.id, input, user, false);
  revalidatePath("/instellingen/back-up");
  return result;
}

/** Haalt een mislukte download uit het overzicht. Een gelukte blijft staan, zodat altijd te zien is wie een kopie heeft. */
export async function removeFailedExport(id: string): Promise<ActionResult> {
  const { organization } = await requireOrganization();
  if (!canManageOrganization(organization.role)) return { ok: false, message: "Alleen een eigenaar of beheerder kan dit." };
  if (organization.restriction) return refused(organization.restriction);
  const isRemoved = z.uuid().safeParse(id).success && (await deleteFailedExport(organization.id, id));
  revalidatePath("/instellingen/back-up");
  return isRemoved ? { ok: true } : { ok: false, message: "Deze regel kan niet weg." };
}
