import type { Metadata } from "next";

import { getBackupSettings } from "@/lib/backups/service";
import { requirePlatformAdmin } from "@/lib/session";

import { BackupSettingsForm } from "./backup-settings-form";

export const metadata: Metadata = { title: "Instellingen voor back-ups" };

export default async function BackupSettingsPage() {
  await requirePlatformAdmin();
  const { remoteSecret, updatedAt, ...settings } = await getBackupSettings();
  return <BackupSettingsForm key={updatedAt.getTime()} settings={settings} hasSecret={remoteSecret !== ""} />;
}
