import "server-only";

import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { extract, pack } from "tar-stream";
import { z } from "zod";

import { BackupError } from "@/lib/backups/error";
import { storagePath } from "@/lib/storage";

/** Eén back-up is één tar-bestand: de database, alle bestanden en een inhoudsopgave met controlegetallen. */

const DATABASE = "database.dump";
const MANIFEST = "inhoud.json";
const FILES = "bestanden/";
const MAX_MANIFEST = 200 * 1024 * 1024;
/** Alleen gewone mappen en bestandsnamen, zodat een bestand nooit buiten STORAGE_DIR terechtkomt. */
const SAFE_NAME = /^[\w-][\w.-]*(\/[\w-][\w.-]*)*$/;

const checksum = z.string().regex(/^[0-9a-f]{64}$/);
const manifestSchema = z.object({
  format: z.literal(1),
  app: z.literal("weFactly"),
  version: z.string().max(50),
  createdAt: z.iso.datetime(),
  postgres: z.number().int(),
  database: z.object({ size: z.number(), sha256: checksum }),
  tables: z.array(z.object({ name: z.string(), rows: z.string(), hash: z.string() })).min(1),
  files: z.array(z.object({ name: z.string().regex(SAFE_NAME), size: z.number(), sha256: checksum })),
});
export type Manifest = z.infer<typeof manifestSchema>;

const damaged = (detail: string) => new BackupError(`Het bestand is beschadigd of geen back-up van weFactly. ${detail}`);

export async function hashFile(file: string) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk as Buffer);
  return hash.digest("hex");
}

/** Alle bestanden in een map, met een pad zoals "logo/abc.png". */
async function listFiles(root: string) {
  const entries = await readdir(root, { recursive: true, withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"))
    .filter((name) => SAFE_NAME.test(name))
    .sort();
}

/** Zonder `root` gaan de bestanden uit STORAGE_DIR mee. Namen in `skipped` blijven eruit. */
export async function writeArchive(
  target: string,
  dump: string,
  info: Pick<Manifest, "version" | "createdAt" | "postgres" | "tables">,
  { root = storagePath(), skipped = new Set() }: { root?: string; skipped?: Set<string> } = {},
) {
  const tar = pack();
  const hash = createHash("sha256");
  const written = pipeline(
    tar,
    new Transform({
      transform(chunk: Buffer, _, done) {
        hash.update(chunk);
        done(null, chunk);
      },
    }),
    createWriteStream(target, { mode: 0o600 }),
  );
  const mtime = new Date(info.createdAt);
  const addBuffer = (name: string, content: Buffer) =>
    new Promise<void>((resolve, reject) => {
      tar.entry({ name, mtime, mode: 0o600 }, content, (error) => (error ? reject(error) : resolve()));
    });

  const build = async () => {
    const database = { size: (await stat(dump)).size, sha256: await hashFile(dump) };
    await new Promise<void>((resolve, reject) => {
      const entry = tar.entry({ name: DATABASE, size: database.size, mtime, mode: 0o600 }, (error) => (error ? reject(error) : resolve()));
      const source = createReadStream(dump);
      source.on("error", reject);
      source.pipe(entry);
    });
    const files: Manifest["files"] = [];
    for (const name of await listFiles(root)) {
      if (skipped.has(name)) continue;
      let content: Buffer;
      try {
        content = await readFile(path.join(/* turbopackIgnore: true */ root, name));
      } catch (error) {
        // Intussen verwijderd, bijvoorbeeld een vervangen logo.
        if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
        throw error;
      }
      await addBuffer(FILES + name, content);
      files.push({ name, size: content.length, sha256: createHash("sha256").update(content).digest("hex") });
    }
    const manifest: Manifest = { format: 1, app: "weFactly", ...info, database, files };
    await addBuffer(MANIFEST, Buffer.from(JSON.stringify(manifest)));
    tar.finalize();
    return manifest;
  };

  try {
    // Zonder race blijft het schrijven eindeloos wachten als de schijf vol is.
    const manifest = await Promise.race([build(), written.then(() => new Promise<never>(() => {}))]);
    await written;
    return { manifest, sha256: hash.digest("hex"), size: (await stat(target)).size };
  } catch (error) {
    tar.destroy();
    await written.catch(() => {});
    throw error;
  }
}

/** Pakt een back-up uit in een lege map en controleert elk bestand met de inhoudsopgave. */
export async function readArchive(file: string, directory: string): Promise<{ manifest: Manifest; dump: string }> {
  const dump = path.join(directory, DATABASE);
  const found = new Map<string, { size: number; sha256: string }>();
  let manifestText: Buffer | null = null;

  const source = createReadStream(file);
  const tar = extract();
  source.on("error", (error) => tar.destroy(error));
  source.pipe(tar);
  try {
    for await (const entry of tar) {
      const { name, type, size = 0 } = entry.header;
      const isFile = name.startsWith(FILES) && SAFE_NAME.test(name.slice(FILES.length));
      if (type !== "file" || found.has(name) || !(isFile || name === DATABASE || name === MANIFEST)) throw damaged("Er staat iets in dat er niet hoort.");
      if (name === MANIFEST) {
        if (size > MAX_MANIFEST) throw damaged("De inhoudsopgave is te groot.");
        const chunks: Buffer[] = [];
        for await (const chunk of entry) chunks.push(chunk as Buffer);
        manifestText = Buffer.concat(chunks);
        continue;
      }
      const target = name === DATABASE ? dump : path.join(directory, name);
      await mkdir(path.dirname(target), { recursive: true });
      const hash = createHash("sha256");
      await pipeline(
        async function* () {
          for await (const chunk of entry) {
            hash.update(chunk as Buffer);
            yield chunk;
          }
        },
        createWriteStream(target, { mode: 0o600 }),
      );
      found.set(name, { size, sha256: hash.digest("hex") });
    }
  } catch (error) {
    if (error instanceof BackupError || (error as NodeJS.ErrnoException).syscall) throw error;
    throw damaged("Het is niet volledig te lezen.");
  } finally {
    source.destroy();
  }

  if (!manifestText) throw damaged("De inhoudsopgave ontbreekt.");
  let manifest: Manifest;
  try {
    manifest = manifestSchema.parse(JSON.parse((manifestText as Buffer).toString("utf8")));
  } catch {
    throw damaged("De inhoudsopgave klopt niet.");
  }
  const expected = [{ name: DATABASE, ...manifest.database }, ...manifest.files.map((item) => ({ ...item, name: FILES + item.name }))];
  for (const item of expected) {
    const actual = found.get(item.name);
    if (!actual) throw damaged(`${item.name} ontbreekt.`);
    if (actual.size !== item.size || actual.sha256 !== item.sha256) throw damaged(`${item.name} is gewijzigd.`);
  }
  if (found.size !== expected.length) throw damaged("Er staan meer bestanden in dan in de inhoudsopgave.");
  return { manifest, dump };
}

/** Map met de uitgepakte bestanden van readArchive. */
export const filesIn = (directory: string) => path.join(directory, FILES);

/** Zet de uitgepakte bestanden in STORAGE_DIR. Namen zijn uniek, dus wat er al staat hoort er ook. */
export async function restoreFiles(directory: string, manifest: Manifest, skipped: Set<string>) {
  for (const { name } of manifest.files) {
    if (skipped.has(name)) continue;
    const target = storagePath(name);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, await readFile(path.join(directory, FILES, name)));
  }
}
