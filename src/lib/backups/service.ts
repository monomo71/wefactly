import "server-only";

import { randomUUID } from "node:crypto";
import { mkdir, readdir, rename, rm, stat } from "node:fs/promises";
import { and, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";

import { db } from "@/db";
import { backup, backupSettings, newsletterMailing, organizationDeletion, platformSettings } from "@/db/schema";
import { filesIn, hashFile, readArchive, restoreFiles, writeArchive } from "@/lib/backups/archive";
import { BackupError, toBackupMessage } from "@/lib/backups/error";
import { backupPath, type BackupKind, parseFileName, toFileName, UPDATER } from "@/lib/backups/files";
import { dropDatabase, recoverDatabases, dumpDatabase, restoreToTrial, swapDatabase, toContents, upgradeTrial, withBackupLock, withClient } from "@/lib/backups/postgres";
import { deleteRemote, downloadRemote, listRemote, type Remote, toRemote, uploadRemote } from "@/lib/backups/remote";
import { selectKept } from "@/lib/backups/retention";
import { currentHour, formatMoment, today } from "@/lib/dates";
import { getPlatformSettings } from "@/lib/mail/account";
import { sendBackupFailedMail } from "@/lib/mail/platform";
import { purgeRows } from "@/lib/purge";

export type Backup = typeof backup.$inferSelect;

const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "";
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** Een veiligheidsback-up en een mislukte back-up verdwijnen na deze tijd vanzelf. */
const SAFETY_DAYS = 30;
const FAILED_DAYS = 14;
const MAX_ATTEMPTS = 3;
const WORK_PREFIX = ".bezig-";
const ABORTED = "Afgebroken doordat de server stopte.";
const BUSY = "Er is al een back-up bezig. Wacht tot die klaar is.";

export async function getBackupSettings() {
  const [row] = await db.select().from(backupSettings);
  if (row) return row;
  const [created] = await db.insert(backupSettings).values({ id: 1 }).onConflictDoNothing().returning();
  return created ?? (await db.select().from(backupSettings))[0];
}

export const listBackups = () => db.select().from(backup).orderBy(desc(backup.createdAt));

export async function getLastGood() {
  const [row] = await db.select().from(backup).where(and(eq(backup.status, "ok"), inArray(backup.kind, ["automatic", "manual"]))).orderBy(desc(backup.createdAt)).limit(1);
  return row ?? null;
}

const update = (id: string, values: Partial<typeof backup.$inferInsert>) => db.update(backup).set(values).where(eq(backup.id, id));

/** Werkmap die altijd weer wordt opgeruimd. */
async function withWorkDirectory<T>(work: (directory: string) => Promise<T>) {
  const directory = backupPath(WORK_PREFIX + randomUUID());
  await mkdir(directory, { recursive: true, mode: 0o700 });
  try {
    return await work(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

/** Leest een back-up volledig, zet hem terug in een proefdatabase en vergelijkt alles. Geeft de proefdatabase aan `onTrial` voordat die verdwijnt. */
async function checkArchive<T>(file: string, directory: string, onTrial: (trial: string, manifest: Awaited<ReturnType<typeof readArchive>>["manifest"]) => Promise<T>) {
  const { manifest, dump } = await readArchive(file, directory);
  let trial = "";
  try {
    await restoreToTrial(dump, manifest, (name) => {
      trial = name;
    });
    return await onTrial(trial, manifest);
  } finally {
    if (trial) await dropDatabase(trial);
  }
}

async function verify(row: Pick<Backup, "id" | "sha256">, file: string) {
  await update(row.id, { message: "Controleren in een proefdatabase" });
  const sha256 = await hashFile(file);
  if (row.sha256 && sha256 !== row.sha256) throw new BackupError("Het bestand is gewijzigd sinds de back-up is gemaakt.");
  await withWorkDirectory((directory) =>
    checkArchive(file, directory, async (_, manifest) => {
      await update(row.id, {
        status: "ok",
        message: "",
        sha256,
        sizeBytes: (await stat(file)).size,
        checkedAt: new Date(),
        createdAt: new Date(manifest.createdAt),
        appVersion: manifest.version,
        contents: toContents(manifest.tables),
      });
    }),
  );
}

async function copyToRemote(row: Pick<Backup, "id" | "fileName">, remote: Remote | null) {
  if (!remote) return;
  const [{ sha256 }] = await db.select({ sha256: backup.sha256 }).from(backup).where(eq(backup.id, row.id));
  await uploadRemote(remote, row.fileName, backupPath(row.fileName), sha256);
  await update(row.id, { remote: "ok", remoteMessage: "" });
}

/** Maakt en controleert een back-up. Gooit een fout als er iets misging; de rij is dan al bijgewerkt. */
async function perform(row: Backup, copies: boolean) {
  try {
    await withWorkDirectory(async (directory) => {
      const dump = `${directory}/database.dump`;
      const { tables, postgres } = await dumpDatabase(dump);
      await update(row.id, { message: "Bestanden toevoegen" });
      const target = `${directory}/${row.fileName}`;
      const { sha256, size } = await writeArchive(target, dump, { version: APP_VERSION, createdAt: row.createdAt.toISOString(), postgres, tables });
      await rename(target, backupPath(row.fileName));
      await update(row.id, { isLocal: true, sha256, sizeBytes: size, appVersion: APP_VERSION, contents: toContents(tables) });
      row = { ...row, sha256 };
    });
    await verify(row, backupPath(row.fileName));
  } catch (error) {
    await update(row.id, { status: "failed", message: toBackupMessage(error) });
    throw error;
  }
  if (!copies) return;
  try {
    await copyToRemote(row, toRemote(await getBackupSettings()));
  } catch (error) {
    const message = toBackupMessage(error);
    await update(row.id, { remote: "failed", remoteMessage: message });
    throw new BackupError(`De back-up zelf is goed, maar de kopie in de opslag is mislukt. ${message}`);
  }
}

async function insertRow(kind: BackupKind, by: string, message = "Database bewaren") {
  // Op de seconde, want die staat in de bestandsnaam.
  const createdAt = new Date(Math.floor(Date.now() / 1000) * 1000);
  const [row] = await db.insert(backup).values({ fileName: toFileName(kind, createdAt), kind, status: "running", message, createdAt, createdByName: by }).returning();
  return row;
}

/**
 * Start werk op de achtergrond en wacht alleen tot duidelijk is of het kan beginnen.
 * `begin` legt vast wat er gaat gebeuren, `work` doet het.
 */
function startInBackground<T>(begin: () => Promise<T>, work: (value: T) => Promise<void>): Promise<void> {
  return new Promise((resolve, reject) => {
    withBackupLock(async () => {
      const value = await begin();
      resolve();
      await work(value).catch((error) => toBackupMessage(error));
      return true;
    }).then((done) => {
      if (done === null) reject(new BackupError(BUSY));
    }, reject);
  });
}

/** Zet de kopie van vóór het bijwerken in de lijst en controleert hem op de achtergrond. */
export async function registerUpdateCopy(fileName: string) {
  const parsed = parseFileName(fileName);
  if (!parsed) return;
  const [row] = await db.insert(backup).values({ fileName, ...parsed, status: "unchecked", isLocal: true, createdByName: UPDATER }).onConflictDoNothing().returning();
  if (row) await startCheck(row.id);
}

export const startManualBackup = (by: string) => startInBackground(() => insertRow("manual", by), (row) => perform(row, true));

async function getBackup(id: string) {
  const [row] = await db.select().from(backup).where(eq(backup.id, id));
  if (!row) throw new BackupError("Deze back-up bestaat niet meer.");
  if (row.status === "running") throw new BackupError(BUSY);
  return row;
}

/** Het bestand op de server, of anders de kopie uit de opslag. */
export async function withBackupFile<T>(row: Backup, work: (file: string) => Promise<T>) {
  const local = backupPath(row.fileName);
  if (row.isLocal && (await stat(local).catch(() => null))) return work(local);
  const remote = row.remote === "ok" ? toRemote(await getBackupSettings()) : null;
  if (!remote) throw new BackupError("Het bestand van deze back-up staat niet meer op de server.");
  return withWorkDirectory(async (directory) => {
    const file = `${directory}/${row.fileName}`;
    await downloadRemote(remote, row.fileName, file);
    return work(file);
  });
}

export const startCheck = (id: string) =>
  startInBackground(
    async () => {
      const row = await getBackup(id);
      await update(id, { status: "running", message: "Bestand ophalen" });
      return row;
    },
    async (row) => {
      try {
        await withBackupFile(row, (file) => verify(row, file));
      } catch (error) {
        await update(row.id, { status: "failed", message: toBackupMessage(error) });
      }
    },
  );

export const startRemoteCopy = (id: string) =>
  startInBackground(
    async () => {
      const row = await getBackup(id);
      const remote = toRemote(await getBackupSettings());
      if (!remote) throw new BackupError("De opslag is niet ingesteld.");
      if (!row.isLocal || row.status !== "ok") throw new BackupError("Alleen een goedgekeurde back-up op de server kan worden gekopieerd.");
      await update(id, { status: "running", message: "Kopie maken" });
      return { row, remote };
    },
    async ({ row, remote }) => {
      try {
        await copyToRemote(row, remote);
      } catch (error) {
        await update(row.id, { remote: "failed", remoteMessage: toBackupMessage(error) });
      }
      await update(row.id, { status: "ok", message: "" });
    },
  );

/** Controleert een aangeleverd bestand en zet het in de lijst. `receive` schrijft het bestand weg. */
export async function importBackup(by: string, receive: (target: string) => Promise<void>) {
  const incoming = backupPath(`${WORK_PREFIX}import-${randomUUID()}.tar`);
  await mkdir(backupPath(), { recursive: true, mode: 0o700 });
  try {
    await receive(incoming);
    await startInBackground(
      async () => {
        const row = await insertRow("imported", by, "Bestand controleren");
        await rename(incoming, backupPath(row.fileName));
        return row;
      },
      async (row) => {
        try {
          await verify(row, backupPath(row.fileName));
          await update(row.id, { isLocal: true });
        } catch (error) {
          await rm(backupPath(row.fileName), { force: true });
          await update(row.id, { status: "failed", message: toBackupMessage(error) });
        }
      },
    );
  } finally {
    await rm(incoming, { force: true });
  }
}

async function remove(row: Backup) {
  if (row.remote === "ok") {
    const remote = toRemote(await getBackupSettings());
    // Is de opslag intussen uitgezet, dan blijft de kopie daar staan.
    if (remote) await deleteRemote(remote, row.fileName);
  }
  await rm(backupPath(row.fileName), { force: true });
  await db.delete(backup).where(eq(backup.id, row.id));
}

export async function deleteBackup(id: string) {
  const done = await withBackupLock(async () => {
    await remove(await getBackup(id));
    return true;
  });
  if (!done) throw new BackupError(BUSY);
}

/** Ruimt oude back-ups op. Alleen goedgekeurde automatische back-ups tellen mee voor wat er blijft. */
async function cleanUp() {
  const settings = await getBackupSettings();
  const rows = await listBackups();
  const automatic = rows.filter((row) => row.kind === "automatic" && row.status === "ok");
  const kept = selectKept(automatic, { daily: settings.keepDaily, weekly: settings.keepWeekly, monthly: settings.keepMonthly });
  const isOld = (row: Backup, days: number) => row.createdAt.getTime() < Date.now() - days * DAY;
  const expired = [
    ...automatic.filter((row) => !kept.has(row.id)),
    ...rows.filter((row) => row.kind === "safety" && row.status === "ok" && isOld(row, SAFETY_DAYS)),
    // Een mislukte back-up verdwijnt alleen als er een goede is van daarna.
    ...rows.filter((row) => row.status === "failed" && isOld(row, FAILED_DAYS) && automatic.some((good) => good.createdAt > row.createdAt)),
  ];
  for (const row of expired) {
    try {
      await remove(row);
    } catch (error) {
      // Blijft in de lijst staan en gaat de volgende keer weer mee.
      console.error(`Oude back-up ${row.fileName} is niet verwijderd: ${toBackupMessage(error)}`);
    }
  }
}

/** Zet back-ups in de lijst die wel op de server of in de opslag staan maar nog niet bekend zijn, bijvoorbeeld na een verhuizing. */
export async function findBackups() {
  const remote = toRemote(await getBackupSettings());
  const [localNames, remoteFiles, rows] = await Promise.all([readdir(backupPath()).catch(() => [] as string[]), remote ? listRemote(remote) : [], db.select().from(backup)]);
  const known = new Map(rows.map((row) => [row.fileName, row]));
  let added = 0;
  const register = async (name: string, values: Partial<typeof backup.$inferInsert>) => {
    const parsed = parseFileName(name);
    const row = known.get(name);
    if (!parsed || row?.status === "running") return;
    if (row) {
      await update(row.id, values);
      return;
    }
    const [created] = await db.insert(backup).values({ fileName: name, ...parsed, status: "unchecked", ...values }).onConflictDoNothing().returning();
    if (!created) return;
    known.set(name, created);
    added += 1;
  };
  for (const name of localNames) await register(name, { isLocal: true, ...(known.has(name) ? {} : { sizeBytes: (await stat(backupPath(name))).size }) });
  for (const { name, size } of remoteFiles) await register(name, { remote: "ok", remoteMessage: "", ...(known.has(name) ? {} : { sizeBytes: size }) });
  return added;
}

/** Resten van werk dat is afgebroken doordat de server stopte. */
async function recover() {
  // Eerst, want de database kan nog op slot staan.
  await recoverDatabases();
  await db.update(backup).set({ status: "failed", message: ABORTED }).where(eq(backup.status, "running"));
  const names = await readdir(backupPath()).catch(() => [] as string[]);
  // Een import die nog binnenkomt staat ook in een werkbestand, dus alleen wat oud is.
  for (const name of names.filter((item) => item.startsWith(WORK_PREFIX))) {
    const info = await stat(backupPath(name)).catch(() => null);
    if (info && info.mtimeMs < Date.now() - DAY) await rm(backupPath(name), { recursive: true, force: true });
  }
}

type Deletion = typeof organizationDeletion.$inferSelect;

/** Haalt verwijderde bedrijven uit een teruggezette back-up. Geeft de bestanden die er ook uit moeten, of null als ze er niet in stonden. */
async function purgeTrial(trial: string, deletions: Deletion[]) {
  return withClient(trial, async (client) => {
    const files = new Set<string>();
    let isFound = false;
    await client.query("begin");
    for (const deletion of deletions) {
      const removed = await purgeRows(client, deletion);
      if (removed) isFound = true;
      for (const name of removed ?? []) files.add(name);
    }
    await client.query("commit");
    return isFound ? files : null;
  });
}

/**
 * Maakt een back-up opnieuw zonder de verwijderde bedrijven. De nieuwe versie wordt eerst helemaal gecontroleerd en
 * vervangt pas dan de oude. Het moment van de back-up blijft hetzelfde.
 */
async function cleanBackup(row: Backup, deletions: Deletion[]) {
  const remote = row.remote === "ok" ? toRemote(await getBackupSettings()) : null;
  if (row.remote === "ok" && !remote) throw new BackupError("De kopie in de online opslag is niet aan te passen, want die opslag staat uit.");
  const { status, message } = row;
  const done = { cleanedFor: [...row.cleanedFor, ...deletions.map((item) => item.id)] };
  await update(row.id, { status: "running", message: "Verwijderd bedrijf eruit halen" });
  try {
    await withBackupFile(row, (file) =>
      withWorkDirectory(async (directory) => {
        const target = `${directory}/${row.fileName}`;
        const written = await checkArchive(file, directory, async (trial, manifest) => {
          const skipped = await purgeTrial(trial, deletions);
          if (!skipped) return null;
          const dump = `${directory}/opgeschoond.dump`;
          const { tables, postgres } = await dumpDatabase(dump, trial);
          const { sha256, size } = await writeArchive(target, dump, { version: manifest.version, createdAt: manifest.createdAt, postgres, tables }, { root: filesIn(directory), skipped });
          return { sha256, sizeBytes: size, contents: toContents(tables) };
        });
        if (!written) {
          // Stopte de server net na het vervangen, dan staat de goede versie er al en is die zojuist helemaal gecontroleerd.
          if (message === ABORTED) await update(row.id, { sha256: await hashFile(file), sizeBytes: (await stat(file)).size, status: "ok", message: "", checkedAt: new Date() });
          return;
        }
        await withWorkDirectory((check) => checkArchive(target, check, async () => {}));
        if (remote) await uploadRemote(remote, row.fileName, target, written.sha256);
        if (row.isLocal) await rename(target, backupPath(row.fileName));
        // Net gecontroleerd, dus ook goed als dat nog niet eerder was gebeurd.
        await update(row.id, { ...written, status: "ok", message: "", checkedAt: new Date() });
      }),
    );
  } catch (error) {
    await update(row.id, { status, message });
    throw error;
  }
  const [{ status: current }] = await db.select({ status: backup.status }).from(backup).where(eq(backup.id, row.id));
  await update(row.id, { ...done, ...(current === "running" ? { status, message } : {}) });
}

/** Haalt verwijderde bedrijven uit alle back-ups. Lukt er een niet, dan volgt een uur later een nieuwe poging. */
async function cleanDeletedOrganizations() {
  const open = await db
    .select()
    .from(organizationDeletion)
    .where(and(isNotNull(organizationDeletion.deletedAt), eq(organizationDeletion.cleanBackups, true), isNull(organizationDeletion.backupsCleanedAt)));
  if (!open.some((item) => !item.backupsTriedAt || item.backupsTriedAt.getTime() < Date.now() - HOUR)) return;

  await withBackupLock(async () => {
    const problems = new Map<string, string>();
    for (const row of await listBackups()) {
      if (!row.isLocal && row.remote !== "ok") continue;
      const missing = open.filter((item) => !row.cleanedFor.includes(item.id) && item.deletedAt && row.createdAt < item.deletedAt);
      if (missing.length === 0) continue;
      try {
        await cleanBackup(row, missing);
      } catch (error) {
        const problem = `Back-up van ${formatMoment(row.createdAt)}: ${toBackupMessage(error)}`;
        for (const item of missing) problems.set(item.id, problem);
      }
    }
    for (const { id } of open) {
      const problem = problems.get(id);
      await db
        .update(organizationDeletion)
        .set(problem ? { backupsTriedAt: new Date(), backupsMessage: problem } : { backupsTriedAt: new Date(), backupsCleanedAt: new Date(), backupsMessage: "" })
        .where(eq(organizationDeletion.id, id));
    }
  });
}

const state = globalThis as unknown as { backupRecovered?: boolean; restoreJobs?: Map<string, RestoreJob> };

/** Wordt elke minuut aangeroepen. Maakt de back-up van vandaag als die er nog niet is. */
export async function runBackupSchedule() {
  if (!state.backupRecovered) {
    // Lukt het slot niet, dan is er nog iets bezig. Dan volgt dit de volgende keer.
    state.backupRecovered = (await withBackupLock(async () => (await recover(), true))) ?? false;
  }
  await cleanDeletedOrganizations();
  const settings = await getBackupSettings();
  if (!settings.automatic || currentHour() < settings.hour) return;
  const attempts = await db
    .select()
    .from(backup)
    .where(and(eq(backup.kind, "automatic"), eq(sql`(${backup.createdAt} at time zone 'Europe/Amsterdam')::date`, today())))
    .orderBy(desc(backup.createdAt));
  if (attempts.some((row) => row.status === "ok" || row.status === "running") || attempts.length >= MAX_ATTEMPTS) return;
  if (attempts[0] && attempts[0].createdAt.getTime() > Date.now() - HOUR / 2) return;

  await withBackupLock(async () => {
    const row = await insertRow("automatic", "Automatisch");
    try {
      await perform(row, true);
    } catch (error) {
      // Eén mail per dag is genoeg, ook als een nieuwe poging weer mislukt.
      const problem = toBackupMessage(error);
      const lastGood = await getLastGood();
      if (attempts.length === 0) await sendBackupFailedMail(problem, lastGood ? formatMoment(lastGood.createdAt) : "geen");
    }
    await cleanUp();
  });
}

export type RestoreJob = { state: "running" | "done" | "failed"; message: string };
const jobs = (state.restoreJobs ??= new Map());
export const getRestoreJob = (id: string) => jobs.get(id) ?? null;

/**
 * Zet een back-up terug. Tot het omwisselen aan het eind verandert er niets aan de echte gegevens.
 * De voortgang staat in het geheugen: na het omwisselen zijn alle sessies weg en is niemand meer ingelogd.
 */
export async function startRestore(id: string, by: string) {
  const jobId = randomUUID();
  const report = (message: string, jobState: RestoreJob["state"] = "running") => void jobs.set(jobId, { state: jobState, message });
  await startInBackground(
    async () => {
      const row = await getBackup(id);
      report("Back-up controleren in een proefdatabase");
      return row;
    },
    async (row) => {
      try {
        await withBackupFile(row, (file) =>
          withWorkDirectory(async (directory) => {
            if (row.sha256 && (await hashFile(file)) !== row.sha256) throw new BackupError("Het bestand is gewijzigd sinds de back-up is gemaakt.");
            await checkArchive(file, directory, async (trial, manifest) => {
              await upgradeTrial(trial);
              report("Huidige gegevens veiligstellen");
              await perform(await insertRow("safety", by), false);
              report("Gegevens terugzetten");
              const skipped = await keepServerData(trial);
              await restoreFiles(directory, manifest, skipped);
              await swapDatabase(trial);
            });
          }),
        );
        report("De back-up is teruggezet.", "done");
      } catch (error) {
        report(`Er is niets teruggezet. ${toBackupMessage(error)}`, "failed");
      }
    },
  );
  return jobId;
}

/** De lijst met back-ups en de instellingen daarvan horen bij deze server en blijven dus zoals ze nu zijn. */
async function keepServerData(trial: string) {
  const [rows, settings, platform, deleted] = await Promise.all([db.select().from(backup), getBackupSettings(), getPlatformSettings(), db.select().from(organizationDeletion).where(isNotNull(organizationDeletion.deletedAt))]);
  // Een verwijderd bedrijf mag niet terugkomen via een oude back-up die nog niet is opgeschoond, bijvoorbeeld een geïmporteerde.
  const skipped = await purgeTrial(trial, deleted.filter((item) => item.cleanBackups));
  await withClient(trial, async (client) => {
    const target = drizzle(client);
    await target.transaction(async (tx) => {
      await tx.delete(backup);
      for (const row of rows) await tx.insert(backup).values(row);
      await tx.delete(backupSettings);
      await tx.insert(backupSettings).values(settings);
      // Een oude back-up mag registreren niet ongemerkt weer openzetten.
      const paused = { automationPausedAt: new Date(), ...(platform.registrationOpen ? {} : { registrationOpen: false }) };
      for (const row of deleted) await tx.insert(organizationDeletion).values(row).onConflictDoUpdate({ target: organizationDeletion.id, set: row });
      await tx.insert(platformSettings).values({ id: 1, ...paused }).onConflictDoUpdate({ target: platformSettings.id, set: paused });
      // Na de back-up kunnen er al nieuwsbrieven zijn verstuurd. De beheerder kijkt dus eerst.
      await tx.update(newsletterMailing).set({ status: "paused", note: "Er is een back-up teruggezet. Een deel van de ontvangers kan deze mail al hebben." }).where(inArray(newsletterMailing.status, ["scheduled", "sending"]));
    });
  });
  return skipped ?? new Set<string>();
}
