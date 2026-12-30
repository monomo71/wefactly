"use server";

import { revalidatePath } from "next/cache";

import { refused } from "@/lib/access";
import { type FormResult, notAllowed } from "@/lib/form-result";
import { type ConnectResult, type MailValues, removeMailSettings, saveMailSettings, sendTestMail, startMicrosoft } from "@/lib/mail/settings";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";

async function asManager(action: (organizationId: string, user: { id: string; email: string }) => Promise<FormResult>): Promise<FormResult> {
  const { organization, user } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!canManageOrganization(organization.role)) return notAllowed;
  const result = await action(organization.id, user);
  revalidatePath("/instellingen/e-mail");
  return result;
}

export async function saveMail(values: MailValues): Promise<FormResult> {
  return asManager((organizationId) => saveMailSettings(organizationId, values));
}

export async function removeMail(): Promise<FormResult> {
  return asManager((organizationId) => removeMailSettings(organizationId));
}

export async function testMail(): Promise<FormResult> {
  return asManager((organizationId, user) => sendTestMail(organizationId, user.email));
}

export async function connectMicrosoft(): Promise<ConnectResult> {
  const { organization, user } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!canManageOrganization(organization.role)) return { ok: false, message: "Alleen een eigenaar of beheerder kan dit aanpassen." };
  return startMicrosoft(organization.id, user.id);
}
