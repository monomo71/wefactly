import "server-only";

import { statfs } from "node:fs/promises";
import path from "node:path";
import { desc, eq, inArray, min } from "drizzle-orm";

import { db } from "@/db";
import { backup, monitorAlert, user } from "@/db/schema";
import { backupPath } from "@/lib/backups/files";
import { getBackupSettings, getLastGood } from "@/lib/backups/service";
import { formatMoment } from "@/lib/dates";
import { formatSize } from "@/lib/file-size";
import { getMailAccount, getPlatformSettings } from "@/lib/mail/account";
import { sendMonitorMail, sendMonitorSolvedMail } from "@/lib/mail/platform";
import { storagePath } from "@/lib/storage";

/**
 * Bewaakt de server van binnenuit. Of weFactly zelf nog bereikbaar is, kan alleen iemand van buiten zien.
 * Daarvoor zijn de adressen /api/gezondheid en /api/gezondheid/server.
 */

/** `off` is een keuze van de beheerder en geen probleem. */
export type MonitorLevel = "ok" | "off" | "warning" | "problem";
export type MonitorCheck = { key: "disk" | "backup" | "remote" | "mail" | "automation"; name: string; level: MonitorLevel; text: string; href: string | null; /** Gaat hier een mail over weg? */ isMailed: boolean };

const TWO_DAYS = 2 * 24 * 60 * 60 * 1000;
const DISK_PROBLEM = 90;
const REPEAT_AFTER = 7 * 24 * 60 * 60 * 1000;
const diskWarning = () => Number(process.env.DISK_WARN_PERCENT) || 80;

/** De volste schijf waar weFactly op schrijft, met dezelfde telling als `df`. Bestaat een map nog niet, dan telt die erboven. */
async function checkDisk(): Promise<MonitorCheck> {
  const base = { key: "disk" as const, name: "Schijfruimte", href: null, isMailed: true };
  const disks = (await Promise.all([backupPath(), storagePath()].map((directory) => statfs(directory).catch(() => statfs(path.dirname(directory)).catch(() => null))))).filter((disk) => disk !== null);
  if (disks.length === 0) return { ...base, level: "warning", text: "De schijf van de server is niet te lezen." };
  const [fullest] = disks
    .map((disk) => ({ free: disk.bavail * disk.bsize, percent: Math.round((100 * (disk.blocks - disk.bfree)) / Math.max(1, disk.blocks - disk.bfree + disk.bavail)) }))
    .toSorted((a, b) => b.percent - a.percent);
  const level = fullest.percent >= DISK_PROBLEM ? "problem" : fullest.percent >= diskWarning() ? "warning" : "ok";
  return { ...base, level, text: `De schijf van de server is ${fullest.percent}% vol. Er is nog ${formatSize(fullest.free)} vrij.` };
}

async function checkBackups(): Promise<MonitorCheck[]> {
  const [settings, lastGood, [latest], [{ since }]] = await Promise.all([
    getBackupSettings(),
    getLastGood(),
    db.select({ status: backup.status, remote: backup.remote, message: backup.message, remoteMessage: backup.remoteMessage }).from(backup).where(inArray(backup.kind, ["automatic", "manual"])).orderBy(desc(backup.createdAt)).limit(1),
    db.select({ since: min(user.createdAt) }).from(user),
  ]);
  const base = { key: "backup" as const, name: "Back-ups", href: "/beheer/back-ups", isMailed: true };
  const last = lastGood ? `De laatste goede back-up is van ${formatMoment(lastGood.createdAt)}.` : "Er is nog geen goede back-up.";
  // Een nieuwe installatie krijgt twee dagen de tijd.
  const isLate = (lastGood?.createdAt ?? since ?? new Date()).getTime() < Date.now() - TWO_DAYS;
  const local: MonitorCheck = !settings.automatic
    ? { ...base, level: "warning", text: `Automatische back-ups staan uit. ${last}`, isMailed: false }
    : isLate
      ? { ...base, level: "problem", text: `Er is al twee dagen geen goede back-up gemaakt. ${last}` }
      : latest?.status === "failed"
        ? { ...base, level: "warning", text: `De laatste back-up is mislukt. ${latest.message} ${last}`, isMailed: false }
        : { ...base, level: "ok", text: last };
  const remote: MonitorCheck = {
    key: "remote",
    name: "Kopie op een andere plek",
    href: "/beheer/back-ups/instellingen",
    // Over een mislukte kopie gaat al een mail vanuit de back-ups.
    isMailed: false,
    ...(!settings.remoteEnabled
      ? { level: "off", text: "Er gaat geen kopie naar online opslag. Gaat de server stuk, dan ben je ook de back-ups kwijt." }
      : latest?.remote === "failed"
        ? { level: "warning", text: `De laatste kopie is niet aangekomen. ${latest.remoteMessage}` }
        : { level: "ok", text: "Elke back-up gaat ook naar je online opslag." }),
  };
  return [local, remote];
}

export async function getMonitorChecks(): Promise<MonitorCheck[]> {
  const [disk, backups, account, platform] = await Promise.all([checkDisk(), checkBackups(), getMailAccount(null), getPlatformSettings()]);
  return [
    disk,
    ...backups,
    { key: "mail", name: "E-mail van weFactly", href: "/beheer/e-mail", isMailed: false, ...(account ? { level: "ok", text: `Berichten gaan weg vanaf ${account.fromEmail}.` } : { level: "warning", text: "E-mail is nog niet ingesteld. Je krijgt dus ook geen bericht als er iets misgaat." }) },
    { key: "automation", name: "Automatische taken", href: "/beheer/back-ups", isMailed: false, ...(platform.automationPausedAt ? { level: "warning", text: "Ze staan stil sinds er een back-up is teruggezet. Zet ze weer aan bij Back-ups." } : { level: "ok", text: "Herinneringen, betalingen en verlengingen lopen door." }) },
  ];
}

/** Mailt de beheerders bij een nieuw of erger probleem, na een week opnieuw, en als het is opgelost. */
export async function runMonitoring() {
  const checks = (await getMonitorChecks()).filter((check) => check.isMailed || check.level === "ok");
  const alerts = await db.select().from(monitorAlert);
  for (const check of checks) {
    const alert = alerts.find((item) => item.key === check.key);
    if (check.level === "warning" || check.level === "problem") {
      const isWorse = alert?.level === "warning" && check.level === "problem";
      if (alert?.mailedAt && !isWorse && alert.mailedAt.getTime() > Date.now() - REPEAT_AFTER) continue;
      await db.insert(monitorAlert).values({ key: check.key, level: check.level }).onConflictDoUpdate({ target: monitorAlert.key, set: { level: check.level, mailedAt: null } });
      // Lukt de mail niet, dan blijft `mailedAt` leeg en volgt een nieuwe poging.
      if (await sendMonitorMail(check.name, check.text)) await db.update(monitorAlert).set({ mailedAt: new Date() }).where(eq(monitorAlert.key, check.key));
    } else if (alert) {
      if (alert.mailedAt && !(await sendMonitorSolvedMail(check.name, check.text))) continue;
      await db.delete(monitorAlert).where(eq(monitorAlert.key, check.key));
    }
  }
}

const state: { at: number; result: Promise<boolean> | null } = { at: 0, result: null };

/** Voor een dienst van buiten. Een halve minuut bewaard, zodat veel aanvragen de server niet belasten. */
export function isServerHealthy() {
  if (!state.result || state.at < Date.now() - 30_000) {
    state.at = Date.now();
    state.result = getMonitorChecks().then(
      (checks) => !checks.some((check) => check.level === "problem"),
      () => false,
    );
  }
  return state.result;
}
