"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { siteRedirect } from "@/db/schema";
import type { ActionResult } from "@/lib/action-result";
import { type FormResult, invalid } from "@/lib/form-result";
import { requirePlatformAdmin } from "@/lib/session";
import { saveSearchSettings } from "@/lib/website/addresses";

/** Google en Bing geven een hele regel code. Alleen het stuk tussen de aanhalingstekens is nodig. */
const codeSchema = z
  .string()
  .trim()
  .transform((value) => value.match(/content\s*=\s*["']([^"']*)["']/i)?.[1].trim() ?? value)
  .pipe(z.string().max(200, "Deze code is te lang.").regex(/^[\w=.+/-]*$/, "Plak de code zoals je die hebt gekregen."));

export async function saveSearchEngines(values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  await requirePlatformAdmin();
  const parsed = z.object({ googleCode: codeSchema, bingCode: codeSchema }).safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  await saveSearchSettings({ ...parsed.data, allowsAiTraining: "allowsAiTraining" in values });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteRedirect(id: string): Promise<ActionResult> {
  await requirePlatformAdmin();
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { ok: false, message: "Dit adres bestaat niet meer." };
  await db.delete(siteRedirect).where(eq(siteRedirect.id, parsed.data));
  revalidatePath("/beheer/website/adressen");
  return { ok: true };
}
