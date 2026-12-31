import "server-only";

import path from "node:path";

import type { backup } from "@/db/schema";

export type BackupKind = (typeof backup.$inferSelect)["kind"];

/** Staat als maker bij een kopie die vóór het bijwerken is gemaakt. */
export const UPDATER = "Bijwerken";

const suffixes: Record<BackupKind, string> = { automatic: "automatisch", manual: "handmatig", safety: "veiligheid", imported: "import" };
const FILE_NAME = /^wefactly-(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)-(automatisch|handmatig|veiligheid|import)\.tar$/;

/** Plek van een bestand in BACKUP_DIR. */
export function backupPath(...parts: string[]) {
  const root = path.resolve(/* turbopackIgnore: true */ process.env.BACKUP_DIR || "backups");
  return path.join(root, ...parts);
}

/** De tijd in de naam is UTC, zodat twee back-ups bij het verzetten van de klok niet dezelfde naam krijgen. */
export function toFileName(kind: BackupKind, date: Date) {
  const [day, time] = date.toISOString().slice(0, 19).replace(/[-:]/g, "").split("T");
  return `wefactly-${day}-${time}-${suffixes[kind]}.tar`;
}

/** Soort en moment uit een bestandsnaam. Null als het bestand niet van deze pagina komt. */
export function parseFileName(name: string): { kind: BackupKind; createdAt: Date } | null {
  const match = FILE_NAME.exec(name);
  if (!match) return null;
  const [, year, month, day, hour, minute, second, suffix] = match;
  const createdAt = new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}Z`);
  const kind = (Object.keys(suffixes) as BackupKind[]).find((key) => suffixes[key] === suffix);
  return kind && !Number.isNaN(createdAt.getTime()) ? { kind, createdAt } : null;
}
