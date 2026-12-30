"use server";

import { revalidatePath } from "next/cache";

import type { FormResult } from "@/lib/form-result";
import { NEWSLETTER } from "@/lib/mail/account";
import { type ConnectResult, type MailValues, removeMailSettings, saveMailSettings, sendTestMail, startMicrosoft } from "@/lib/mail/settings";
import { requirePlatformAdmin } from "@/lib/session";

const refresh = () => revalidatePath("/beheer/website/verzendadres");

export async function saveSender(values: MailValues): Promise<FormResult> {
  await requirePlatformAdmin();
  const result = await saveMailSettings(NEWSLETTER, values);
  refresh();
  return result;
}

export async function removeSender(): Promise<FormResult> {
  await requirePlatformAdmin();
  const result = await removeMailSettings(NEWSLETTER);
  refresh();
  return result;
}

export async function testSender(): Promise<FormResult> {
  const { user } = await requirePlatformAdmin();
  return sendTestMail(NEWSLETTER, user.email);
}

export async function connectSender(): Promise<ConnectResult> {
  const { user } = await requirePlatformAdmin();
  return startMicrosoft(NEWSLETTER, user.id);
}
