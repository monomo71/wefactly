import "server-only";

import { z } from "zod";

import type { ExportInput, ExportResult } from "@/components/template/export-panel";
import { confirmPassword } from "@/lib/confirm-password";
import { sendExportMail } from "@/lib/mail/platform";
import { getOwners } from "@/lib/restrictions";

import { startExport } from "./service";

const yearSchema = z.union([z.literal("all").transform(() => null), z.coerce.number().int().min(1900).max(2200)]);
const reasonSchema = z.string().transform((value) => value.replace(/\r\n/g, "\n").trim()).pipe(z.string().min(5, "Vul een reden in. Het bedrijf krijgt die te zien.").max(1000, "Gebruik maximaal 1000 tekens."));

/** Controleert de invoer en het wachtwoord en start de download. `isPlatform` is voor de beheerder van weFactly. */
export async function requestExport(organizationId: string, input: ExportInput, user: { id: string; name: string }, isPlatform: boolean): Promise<ExportResult> {
  const year = yearSchema.safeParse(input?.year);
  if (!year.success) return { ok: false, message: "Kies een periode." };
  const reason = isPlatform ? reasonSchema.safeParse(input.reason) : null;
  if (reason && !reason.success) return { ok: false, message: "Controleer de gemarkeerde velden.", errors: { reason: reason.error.issues[0].message } };
  const wrong = await confirmPassword(String(input.password ?? ""));
  if (wrong) return { ok: false, message: "Controleer de gemarkeerde velden.", errors: { password: wrong } };

  const started = await startExport({ organizationId, year: year.data, user, platformReason: reason?.data });
  if (!started.ok) return started;
  if (!reason) return { ok: true, id: started.id };

  const owners = await getOwners(organizationId);
  let isSent = owners.length > 0;
  for (const owner of owners) {
    isSent = (await sendExportMail(owner, { organisatie: started.organizationName, periode: year.data === null ? "alle jaren" : `het jaar ${year.data}`, reden: reason.data })) && isSent;
  }
  return { ok: true, id: started.id, warning: isSent ? undefined : "De download is gestart, maar de mail aan de eigenaar is niet verstuurd. Controleer E-mail in Beheer." };
}
