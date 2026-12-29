"use server";

import { revalidatePath } from "next/cache";

import type { FormResult } from "@/lib/form-result";
import { savePlatformSettings } from "@/lib/mail/account";
import { type ConnectResult, type MailValues, removeMailSettings, saveMailSettings, sendTestMail, startMicrosoft } from "@/lib/mail/settings";
import { requirePlatformAdmin } from "@/lib/session";

export async function savePlatformMail(values: MailValues): Promise<FormResult> {
  await requirePlatformAdmin();
  const result = await saveMailSettings(null, values);
  if (result.ok) await savePlatformSettings({ requireVerification: values.requireVerification === "on" });
  revalidatePath("/beheer/e-mail");
  return result;
}

export async function removePlatformMail(): Promise<FormResult> {
  await requirePlatformAdmin();
  const result = await removeMailSettings(null);
  revalidatePath("/beheer/e-mail");
  return result;
}

export async function testPlatformMail(): Promise<FormResult> {
  const { user } = await requirePlatformAdmin();
  return sendTestMail(null, user.email);
}

export async function connectPlatformMicrosoft(): Promise<ConnectResult> {
  const { user } = await requirePlatformAdmin();
  return startMicrosoft(null, user.id);
}
