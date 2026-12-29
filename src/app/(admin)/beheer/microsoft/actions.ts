"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { type FormResult, invalid } from "@/lib/form-result";
import { getPlatformSettings, savePlatformSettings } from "@/lib/mail/account";
import { MICROSOFT_APP_CONTEXT } from "@/lib/mail/microsoft";
import { encrypt } from "@/lib/secrets";
import { requirePlatformAdmin } from "@/lib/session";

const schema = z.object({
  microsoftClientId: z.string().trim().pipe(z.union([z.literal(""), z.guid("Vul de toepassings-id in, bijvoorbeeld 1a2b3c4d-....")])),
  microsoftTenant: z.string().trim().toLowerCase().transform((value) => value || "common").pipe(z.union([z.enum(["common", "organizations"]), z.guid("Vul common in, of de id van je eigen tenant.")])),
  secret: z.string().trim().max(500, "Gebruik maximaal 500 tekens."),
});

/** Een leeg toepassings-id zet de koppeling uit. */
export async function saveMicrosoftApp(values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  await requirePlatformAdmin();
  const parsed = schema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  const { secret, ...fields } = parsed.data;
  const current = await getPlatformSettings();

  let microsoftSecret = "";
  if (fields.microsoftClientId) {
    if (secret) microsoftSecret = encrypt(secret, MICROSOFT_APP_CONTEXT);
    else if (current.microsoftClientId === fields.microsoftClientId) microsoftSecret = current.microsoftSecret;
    if (!microsoftSecret) return { ok: false, errors: { secret: "Vul de waarde van het clientgeheim in." } };
  }
  await savePlatformSettings({ ...fields, microsoftSecret });
  revalidatePath("/beheer/microsoft");
  return { ok: true };
}
