import "server-only";

import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

import { MAX_IMAGE_BYTES } from "@/lib/image-rules";
import { storagePath } from "@/lib/storage";

/**
 * Opslag van afbeeldingen. Alleen dit bestand weet waar ze staan: nu in een map (STORAGE_DIR),
 * later eventueel bij een opslagdienst of CDN.
 */
const kinds = {
  producten: { extension: "webp", sizes: { groot: 1200, klein: 160 }, fit: "inside" },
  // Een pdf kan geen WebP bevatten, vandaar PNG.
  logo: { extension: "png", sizes: { groot: 800 }, fit: "inside" },
  // Groot genoeg om de tekst op een schermafbeelding te lezen.
  tickets: { extension: "webp", sizes: { groot: 2400 }, fit: "inside" },
  website: { extension: "webp", sizes: { groot: 2400 }, fit: "inside" },
  // Een profielfoto is altijd vierkant.
  avatar: { extension: "webp", sizes: { groot: 256 }, fit: "cover" },
} as const;

export type ImageKind = keyof typeof kinds;
export type ImageSize = "groot" | "klein";

const sizesOf = (kind: ImageKind) => Object.entries(kinds[kind].sizes) as [ImageSize, number][];

function filePath(kind: ImageKind, imageId: string, size: ImageSize) {
  return storagePath(kind, `${imageId}-${size}.${kinds[kind].extension}`);
}

/** Een grote foto kost bij het verkleinen een paar honderd MB geheugen, dus hoogstens twee tegelijk. */
const MAX_AT_ONCE = 2;
let busy = 0;
const queue: (() => void)[] = [];
const waitForTurn = () => (busy < MAX_AT_ONCE ? void busy++ : new Promise<void>((resolve) => queue.push(resolve)));
function finishTurn() {
  const next = queue.shift();
  if (next) next();
  else busy--;
}

/** Slaat een upload op en geeft het id, of null als het geen bruikbare afbeelding is. */
export async function storeImage(kind: ImageKind, file: File): Promise<string | null> {
  if (file.size > MAX_IMAGE_BYTES) return null;
  const input = Buffer.from(await file.arrayBuffer());

  let output: [ImageSize, Buffer][];
  await waitForTurn();
  try {
    const { format } = await sharp(input).metadata();
    if (!["jpeg", "png", "webp"].includes(format ?? "")) return null;
    // Opnieuw opslaan verwijdert ook verborgen gegevens, zoals de locatie van een foto.
    output = await Promise.all(
      sizesOf(kind).map(async ([size, pixels]): Promise<[ImageSize, Buffer]> => {
        const image = sharp(input, { limitInputPixels: 50_000_000 })
          .rotate()
          .resize({ width: pixels, height: pixels, fit: kinds[kind].fit, withoutEnlargement: kinds[kind].fit === "inside" });
        return [size, await (kinds[kind].extension === "png" ? image.png() : image.webp({ quality: 82 })).toBuffer()];
      }),
    );
  } catch {
    return null;
  } finally {
    finishTurn();
  }

  const imageId = randomUUID();
  await mkdir(path.dirname(filePath(kind, imageId, "groot")), { recursive: true, mode: 0o700 });
  try {
    await Promise.all(output.map(([size, data]) => writeFile(filePath(kind, imageId, size), data, { mode: 0o600 })));
  } catch (error) {
    await deleteImage(kind, imageId);
    throw error;
  }
  return imageId;
}

export function readImage(kind: ImageKind, imageId: string, size: ImageSize) {
  return readFile(filePath(kind, imageId, size));
}

/** Een achtergebleven bestand is onschuldig, dus een fout hier mag het opslaan niet laten mislukken. */
export async function deleteImage(kind: ImageKind, imageId: string) {
  const results = await Promise.allSettled(sizesOf(kind).map(([size]) => rm(filePath(kind, imageId, size), { force: true })));
  for (const result of results) if (result.status === "rejected") console.error("Afbeelding verwijderen mislukt", result.reason);
}
