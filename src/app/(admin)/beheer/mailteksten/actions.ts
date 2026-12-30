"use server";

import { revalidatePath } from "next/cache";

import type { FormResult } from "@/lib/form-result";
import { saveMailStyle, saveTemplate } from "@/lib/mail/template-store";
import { requirePlatformAdmin } from "@/lib/session";

export async function savePlatformText(kind: string, values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  await requirePlatformAdmin();
  const result = await saveTemplate(null, kind, values);
  revalidatePath("/beheer/mailteksten");
  return result;
}

export async function savePlatformStyle(values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  await requirePlatformAdmin();
  const result = await saveMailStyle(null, values);
  revalidatePath("/beheer/mailteksten");
  return result;
}
