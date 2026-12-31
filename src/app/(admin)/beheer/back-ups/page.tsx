import type { Metadata } from "next";

import { UPDATER } from "@/lib/backups/files";
import { getBackupSettings, getLastGood, listBackups } from "@/lib/backups/service";
import { formatMoment } from "@/lib/dates";
import { getMailAccount, getPlatformSettings } from "@/lib/mail/account";
import { requirePlatformAdmin } from "@/lib/session";

import { BackupsView } from "./backups-view";

export const metadata: Metadata = { title: "Back-ups" };

export default async function BackupsPage() {
  await requirePlatformAdmin();
  const [rows, settings, lastGood, platform, account] = await Promise.all([listBackups(), getBackupSettings(), getLastGood(), getPlatformSettings(), getMailAccount(null)]);
  return (
    <BackupsView
      backups={rows.map(({ id, fileName, kind, status, message, createdAt, checkedAt, sizeBytes, appVersion, contents, isLocal, remote, remoteMessage, createdByName }) => ({
        id,
        fileName,
        kind: kind === "safety" && createdByName === UPDATER ? "update" : kind,
        status,
        message,
        createdAt: createdAt.getTime(),
        createdLabel: formatMoment(createdAt),
        checkedLabel: checkedAt && formatMoment(checkedAt),
        sizeBytes,
        appVersion,
        contents,
        isLocal,
        remote,
        remoteMessage,
        createdByName,
      }))}
      lastGood={lastGood && { label: formatMoment(lastGood.createdAt), at: lastGood.createdAt.getTime() }}
      now={new Date().getTime()}
      automatic={settings.automatic}
      hour={settings.hour}
      remoteEnabled={settings.remoteEnabled}
      hasMail={account !== null}
      isPaused={platform.automationPausedAt !== null}
    />
  );
}
