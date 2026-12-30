"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, notInArray } from "drizzle-orm";
import { z } from "zod";

import type { ExportInput, ExportResult } from "@/components/template/export-panel";
import { db } from "@/db";
import { organization, organizationModule } from "@/db/schema";
import { type Access, accessLabels } from "@/lib/access";
import type { ActionResult } from "@/lib/action-result";
import { confirmPassword } from "@/lib/confirm-password";
import { addDays, today } from "@/lib/dates";
import { announceDeletion, cancelDeletion, deleteOrganization } from "@/lib/deletions";
import { requestExport } from "@/lib/export/start";
import { keepInactive } from "@/lib/inactivity";
import { savePlatformSettings } from "@/lib/mail/account";
import { type FormResult, invalid } from "@/lib/form-result";
import { addonModules, type ModuleKey } from "@/lib/modules";
import { getOrganizationDetails, type OrganizationDetails } from "@/lib/organizations";
import { type AccessResult, setAccess } from "@/lib/restrictions";
import { requirePlatformAdmin } from "@/lib/session";
import { resetTwoFactor } from "@/lib/two-factor";
import { startVisit } from "@/lib/visits";

const inputSchema = z.object({
  organizationId: z.string().min(1),
  modules: z.array(z.enum(addonModules.map((item) => item.key) as [ModuleKey, ...ModuleKey[]])),
});

export async function setOrganizationModules(organizationId: string, modules: string[]): Promise<ActionResult> {
  await requirePlatformAdmin();
  const parsed = inputSchema.safeParse({ organizationId, modules });
  if (!parsed.success) return { ok: false, message: "Onbekende module." };
  const input = parsed.data;

  await db.transaction(async (tx) => {
    await tx
      .delete(organizationModule)
      .where(and(eq(organizationModule.organizationId, input.organizationId), notInArray(organizationModule.moduleKey, input.modules)));
    if (input.modules.length > 0) {
      await tx
        .insert(organizationModule)
        .values(input.modules.map((moduleKey) => ({ organizationId: input.organizationId, moduleKey })))
        .onConflictDoNothing();
    }
  });

  revalidatePath("/beheer");
  return { ok: true };
}

const reasonText = z.string().transform((value) => value.replace(/\r\n/g, "\n").trim()).pipe(z.string().max(1000, "Gebruik maximaal 1000 tekens."));
const CHECK_FIELDS = "Controleer de gemarkeerde velden.";
const NO_REASON = "Vul een reden in. Het bedrijf krijgt die te zien.";

const accessSchema = z
  .object({
    access: z.enum(Object.keys(accessLabels) as [Access, ...Access[]]),
    reason: reasonText,
  })
  .refine(({ access, reason }) => access === "open" || reason.length >= 5, { path: ["reason"], message: NO_REASON });

export async function changeAccess(organizationId: string, values: { access: string; reason: string }): Promise<Extract<AccessResult, { ok: true }> | Extract<FormResult, { ok: false }>> {
  const { user } = await requirePlatformAdmin();
  const parsed = accessSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error) as Extract<FormResult, { ok: false }>;
  const result = await setAccess(String(organizationId), parsed.data.access, parsed.data.reason, user.name);
  revalidatePath("/beheer");
  return result;
}

const whole = (min: number, max: number) => z.string().trim().regex(/^\d{1,3}$/, `Vul een heel getal in van ${min} tot en met ${max}.`).transform(Number).refine((value) => value >= min && value <= max, `Vul een heel getal in van ${min} tot en met ${max}.`);
const inactivitySchema = z.object({ inactiveMonths: whole(0, 60), inactiveResponseDays: whole(7, 180) });

/** Wanneer een bedrijf dat niet wordt gebruikt bericht krijgt. */
export async function saveInactivitySettings(values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  await requirePlatformAdmin();
  const parsed = inactivitySchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  await savePlatformSettings(parsed.data);
  revalidatePath("/beheer");
  return { ok: true };
}

/** Zet registreren open of dicht voor iedereen zonder uitnodiging. */
export async function saveRegistration(isOpen: boolean): Promise<ActionResult> {
  await requirePlatformAdmin();
  await savePlatformSettings({ registrationOpen: isOpen === true });
  revalidatePath("/beheer");
  return { ok: true };
}

/** Houdt een ongebruikt bedrijf. De telling begint opnieuw. */
export async function keepOrganization(organizationId: string): Promise<ActionResult> {
  await requirePlatformAdmin();
  const isKept = await keepInactive(String(organizationId));
  revalidatePath("/beheer");
  return isKept ? { ok: true } : { ok: false, message: "Dit bedrijf heeft al gereageerd. Vernieuw de pagina." };
}

const visitSchema = z.object({ reason: reasonText.refine((value) => value.length >= 5, NO_REASON), canEdit: z.boolean() });

/** Logt als beheerder in bij een bedrijf en gaat daar meteen naartoe. */
export async function visitOrganization(organizationId: string, values: { reason: string; canEdit: boolean }): Promise<FormResult> {
  const { user, session } = await requirePlatformAdmin();
  const parsed = visitSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  const isStarted = await startVisit({ organizationId: String(organizationId), sessionId: session.id, admin: { id: user.id, name: user.name }, ...parsed.data });
  if (!isStarted) return { ok: false, message: "Dit bedrijf bestaat niet meer." };
  redirect("/dashboard");
}

type Failed = Extract<FormResult, { ok: false }>;
type Mailed = { ok: true; mail: "sent" | "failed" };

const deletionSchema = z.object({
  deleteOn: z.iso.date("Vul een datum in.").refine((value) => value >= today(), "Kies vandaag of een latere dag.").refine((value) => value <= addDays(today(), 730), "Kies een datum binnen twee jaar."),
  reason: reasonText.refine((value) => value.length >= 5, NO_REASON),
});

export async function announceOrganizationDeletion(organizationId: string, values: { deleteOn: string; reason: string }): Promise<Mailed | Failed> {
  const { user } = await requirePlatformAdmin();
  const parsed = deletionSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error) as Failed;
  const result = await announceDeletion(String(organizationId), parsed.data.deleteOn, parsed.data.reason, user.name);
  revalidatePath("/beheer");
  return result;
}

export async function cancelOrganizationDeletion(organizationId: string): Promise<Mailed | Failed> {
  const { user } = await requirePlatformAdmin();
  const result = await cancelDeletion(String(organizationId), user.name);
  revalidatePath("/beheer");
  return result;
}

export async function deleteOrganizationForGood(organizationId: string, values: { name: string; password: string; removeUsers: boolean; cleanBackups: boolean }): Promise<Mailed | Failed> {
  const { user } = await requirePlatformAdmin();
  const [found] = await db.select({ name: organization.name }).from(organization).where(eq(organization.id, String(organizationId)));
  if (!found) return { ok: false, message: "Dit bedrijf bestaat niet meer." };
  if (String(values.name).trim() !== found.name.trim()) return { ok: false, message: CHECK_FIELDS, errors: { name: "Dit is niet de naam van dit bedrijf." } };
  const wrong = await confirmPassword(String(values.password));
  if (wrong) return { ok: false, message: CHECK_FIELDS, errors: { password: wrong } };
  const result = await deleteOrganization(String(organizationId), { removeUsers: values.removeUsers === true, cleanBackups: values.cleanBackups === true }, user.name);
  revalidatePath("/beheer");
  return result;
}

export async function downloadOrganization(organizationId: string, input: ExportInput): Promise<ExportResult> {
  const { user } = await requirePlatformAdmin();
  return requestExport(String(organizationId), input, user, true);
}

export type DetailsResult = { ok: true; details: OrganizationDetails } | { ok: false; message: string };

export async function loadOrganization(id: string): Promise<DetailsResult> {
  await requirePlatformAdmin();
  const [found] = await db.select({ id: organization.id }).from(organization).where(eq(organization.id, String(id)));
  if (!found) return { ok: false, message: "Dit bedrijf bestaat niet meer." };
  return { ok: true, details: await getOrganizationDetails(found.id) };
}

/** Voor wie zijn telefoon en herstelcodes kwijt is. Diegene stelt de tweede stap daarna opnieuw in. */
export async function resetLogin(organizationId: string, values: { userId: string; isChecked: boolean; password: string }): Promise<FormResult> {
  await requirePlatformAdmin();
  if (values.isChecked !== true) return { ok: false, message: "Controleer eerst of je echt met deze persoon te maken hebt, en zet dan de schakelaar aan." };
  const wrong = await confirmPassword(String(values.password));
  if (wrong) return { ok: false, message: CHECK_FIELDS, errors: { password: wrong } };
  return resetTwoFactor(String(organizationId), String(values.userId));
}
