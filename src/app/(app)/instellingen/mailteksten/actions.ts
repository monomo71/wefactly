"use server";

import { revalidatePath } from "next/cache";

import { refused } from "@/lib/access";
import { type FormResult, notAllowed } from "@/lib/form-result";
import { saveMailStyle, saveTemplate } from "@/lib/mail/template-store";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";

async function asManager(action: (organizationId: string) => Promise<FormResult>): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!canManageOrganization(organization.role)) return notAllowed;
  const result = await action(organization.id);
  revalidatePath("/instellingen/mailteksten");
  return result;
}

export async function saveText(kind: string, values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  return asManager((organizationId) => saveTemplate(organizationId, kind, values));
}

export async function saveStyle(values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  return asManager((organizationId) => saveMailStyle(organizationId, values));
}
