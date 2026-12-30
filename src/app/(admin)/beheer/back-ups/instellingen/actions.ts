"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/db";
import { backupSettings } from "@/db/schema";
import { BackupError } from "@/lib/backups/error";
import { isAllowedEndpoint, REMOTE_SECRET_CONTEXT, testRemote, toRemote } from "@/lib/backups/remote";
import { getBackupSettings } from "@/lib/backups/service";
import { type FormResult, invalid } from "@/lib/form-result";
import { encrypt } from "@/lib/secrets";
import { requirePlatformAdmin } from "@/lib/session";

const amount = (min: number, max: number) => z.string().trim().regex(/^\d+$/, "Vul een heel getal in.").transform(Number).pipe(z.number().min(min, `Vul minimaal ${min} in.`).max(max, `Vul maximaal ${max} in.`));

const schema = z.object({
  hour: amount(0, 23),
  keepDaily: amount(1, 90),
  keepWeekly: amount(0, 104),
  keepMonthly: amount(0, 240),
});

const remoteSchema = z.object({
  remoteEndpoint: z.string().trim().max(300).refine(isAllowedEndpoint, "Vul het adres in, bijvoorbeeld https://s3.voorbeeld.nl."),
  remoteRegion: z.string().trim().max(60).transform((value) => value || "auto").pipe(z.string().regex(/^[\w-]+$/, "Vul de regio in, bijvoorbeeld eu-central-1.")),
  remoteBucket: z.string().trim().regex(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/, "Vul de naam van de bucket in: kleine letters, cijfers en streepjes."),
  remoteFolder: z.string().trim().max(200).transform((value) => value.replace(/^\/+|\/+$/g, "")).pipe(z.string().regex(/^([\w-]+(\/[\w-]+)*)?$/, "Gebruik alleen letters, cijfers, streepjes en schuine strepen.")),
  remoteKeyId: z.string().trim().min(1, "Vul de sleutel-id in.").max(200),
});

export async function saveBackupSettings(values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  await requirePlatformAdmin();
  const remoteEnabled = "remoteEnabled" in values;
  const parsed = remoteEnabled ? schema.extend(remoteSchema.shape).safeParse(values) : schema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);

  const current = await getBackupSettings();
  const next = { ...current, ...parsed.data, automatic: "automatic" in values, remoteEnabled };
  if (remoteEnabled) {
    const secret = String(values.remoteSecret ?? "").trim();
    if (secret) next.remoteSecret = encrypt(secret, REMOTE_SECRET_CONTEXT);
    // De bewaarde sleutel gaat nooit naar een ander adres dan waarvoor hij is ingevuld.
    else if (!current.remoteSecret || current.remoteEndpoint !== next.remoteEndpoint || current.remoteKeyId !== next.remoteKeyId) return { ok: false, errors: { remoteSecret: "Vul de geheime sleutel in." } };
    try {
      const remote = toRemote(next);
      if (remote) await testRemote(remote);
    } catch (error) {
      if (!(error instanceof BackupError)) throw error;
      return { ok: false, message: `Er is niets opgeslagen. ${error.message}` };
    }
  }
  const row = { ...next, updatedAt: new Date() };
  await db.insert(backupSettings).values(row).onConflictDoUpdate({ target: backupSettings.id, set: row });
  revalidatePath("/beheer/back-ups", "layout");
  return { ok: true };
}
