"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { toBackupMessage } from "@/lib/backups/error";
import { deleteBackup, findBackups, startCheck, startManualBackup, startRemoteCopy, startRestore } from "@/lib/backups/service";
import { confirmPassword } from "@/lib/confirm-password";
import { savePlatformSettings } from "@/lib/mail/account";
import { requirePlatformAdmin } from "@/lib/session";

const PATH = "/beheer/back-ups";

async function perform(work: () => Promise<unknown>): Promise<ActionResult> {
  try {
    await work();
    return { ok: true };
  } catch (error) {
    return { ok: false, message: toBackupMessage(error) };
  } finally {
    revalidatePath(PATH);
  }
}

const isId = (id: string) => z.uuid().safeParse(id).success;
const unknown: ActionResult = { ok: false, message: "Deze back-up bestaat niet meer." };

export async function createBackup() {
  const { user } = await requirePlatformAdmin();
  return perform(() => startManualBackup(user.name));
}

export async function checkBackup(id: string) {
  await requirePlatformAdmin();
  return isId(id) ? perform(() => startCheck(id)) : unknown;
}

export async function copyBackup(id: string) {
  await requirePlatformAdmin();
  return isId(id) ? perform(() => startRemoteCopy(id)) : unknown;
}

export async function removeBackup(id: string) {
  await requirePlatformAdmin();
  return isId(id) ? perform(() => deleteBackup(id)) : unknown;
}

export type FindResult = { ok: true; added: number } | { ok: false; message: string };

/** Zoekt back-ups die al in de map of de opslag staan. */
export async function searchBackups(): Promise<FindResult> {
  await requirePlatformAdmin();
  let added = 0;
  const result = await perform(async () => {
    added = await findBackups();
  });
  return result.ok ? { ok: true, added } : result;
}

/** Nodig voor downloaden en importeren. Die lopen via een eigen adres, want de bestanden zijn groot. */
export async function confirmForBackups(password: string): Promise<ActionResult> {
  await requirePlatformAdmin();
  const message = await confirmPassword(password);
  return message ? { ok: false, message } : { ok: true };
}

export type RestoreResult = { ok: true; jobId: string } | { ok: false; message: string };

export async function restoreBackup(id: string, password: string): Promise<RestoreResult> {
  const { user } = await requirePlatformAdmin();
  const message = await confirmPassword(password);
  if (message) return { ok: false, message };
  if (!isId(id)) return { ok: false, message: "Deze back-up bestaat niet meer." };
  try {
    return { ok: true, jobId: await startRestore(id, user.name) };
  } catch (error) {
    return { ok: false, message: toBackupMessage(error) };
  }
}

export async function resumeAutomation(): Promise<ActionResult> {
  await requirePlatformAdmin();
  await savePlatformSettings({ automationPausedAt: null });
  revalidatePath(PATH);
  return { ok: true };
}
