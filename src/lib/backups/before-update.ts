import "server-only";

import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";

import { writeArchive } from "@/lib/backups/archive";
import { backupPath, toFileName } from "@/lib/backups/files";
import { dumpDatabase, updateDatabase } from "@/lib/backups/postgres";

/**
 * Een kopie vóór het bijwerken, voor servers waar het bijwerken buiten weFactly om gaat, zoals met Dockge.
 * Dit draait voordat de database is bijgewerkt. Gebruik hier dus geen tabellen van weFactly.
 */

const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "";
/** De versie die hier het laatst goed is gestart. */
const VERSION_FILE = ".versie";
/** De kopie die al is gemaakt voor een versie die nog niet goed is gestart. Zo maakt elke nieuwe poging niet weer een kopie. */
const PENDING_FILE = ".kopie-voor-bijwerken";

const read = async (name: string) => (await readFile(backupPath(name), "utf8").catch(() => "")).trim();

async function makeCopy() {
  const createdAt = new Date(Math.floor(Date.now() / 1000) * 1000);
  const fileName = toFileName("safety", createdAt);
  const directory = backupPath(`.bezig-bijwerken`);
  await rm(directory, { recursive: true, force: true });
  await mkdir(directory, { recursive: true, mode: 0o700 });
  try {
    const dump = `${directory}/database.dump`;
    const { tables, postgres } = await dumpDatabase(dump);
    await writeArchive(`${directory}/${fileName}`, dump, { version: (await read(VERSION_FILE)) || "onbekend", createdAt: createdAt.toISOString(), postgres, tables });
    await rename(`${directory}/${fileName}`, backupPath(fileName));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
  return fileName;
}

/** Werkt de database bij en geeft de naam van de kopie van daarvoor, als die nodig was. Zonder goede kopie wordt er niet bijgewerkt. */
export async function updateWithCopy(): Promise<string | null> {
  await mkdir(backupPath(), { recursive: true, mode: 0o700 });
  let fileName: string | null = null;
  await updateDatabase(async () => {
    if ((await read(VERSION_FILE)) === APP_VERSION) return;
    const [version, made] = (await read(PENDING_FILE)).split(" ");
    if (version === APP_VERSION && made) {
      fileName = made;
      return;
    }
    console.log("Kopie maken voor het bijwerken");
    fileName = await makeCopy();
    await writeFile(backupPath(PENDING_FILE), `${APP_VERSION} ${fileName}`, { mode: 0o600 });
    console.log(`Kopie gemaakt: ${fileName}`);
  });
  await writeFile(backupPath(VERSION_FILE), APP_VERSION, { mode: 0o600 });
  await rm(backupPath(PENDING_FILE), { force: true });
  return fileName;
}
