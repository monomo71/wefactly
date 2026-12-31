"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { type FormResult, invalid } from "@/lib/form-result";
import { requirePlatformAdmin } from "@/lib/session";
import { saveSiteCompany } from "@/lib/website/company";

const schema = z.object({
  companyId: z.string().min(1, "Kies een bedrijf."),
  legalName: z.string().trim().max(200, "Gebruik maximaal 200 tekens."),
});

export async function saveCompanyChoice(values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  const { user } = await requirePlatformAdmin();
  const parsed = schema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  if (!(await saveSiteCompany(user.id, parsed.data.companyId, parsed.data.legalName))) return { ok: false, errors: { companyId: "Kies een bedrijf waar je zelf bij hoort." } };
  revalidatePath("/", "layout");
  return { ok: true };
}
