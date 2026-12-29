import "server-only";

import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

import { MAX_IMAGE_BYTES } from "@/lib/image-rules";

/**
 * Opslag van productafbeeldingen. Alleen dit bestand weet waar ze staan: nu in een map (STORAGE_DIR),
 * later eventueel bij een opslagdienst of CDN.
 */

export type ImageSize = "groot" | "klein";
const sizes: Record<ImageSize, number> = { groot: 1200, klein: 160 };

function filePath(imageId: string, size: ImageSize) {
  const root = path.resolve(/* turbopackIgnore: true */ process.env.STORAGE_DIR || "storage");
  return path.join(root, "producten", `${imageId}-${size}.webp`);
}

/** Slaat een upload op en geeft het id, of null als het geen bruikbare afbeelding is. */
export async function storeImage(file: File): Promise<string | null> {
  if (file.size > MAX_IMAGE_BYTES) return null;
  const input = Buffer.from(await file.arrayBuffer());

  let output: [ImageSize, Buffer][];
  try {
    const { format } = await sharp(input).metadata();
    if (!["jpeg", "png", "webp"].includes(format ?? "")) return null;
    // Opnieuw opslaan verwijdert ook verborgen gegevens, zoals de locatie van een foto.
    output = await Promise.all(
      (Object.keys(sizes) as ImageSize[]).map(async (size): Promise<[ImageSize, Buffer]> => [
        size,
        await sharp(input, { limitInputPixels: 50_000_000 })
          .rotate()
          .resize({ width: sizes[size], height: sizes[size], fit: "inside", withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer(),
      ]),
    );
  } catch {
    return null;
  }

  const imageId = randomUUID();
  await mkdir(path.dirname(filePath(imageId, "groot")), { recursive: true });
  try {
    await Promise.all(output.map(([size, data]) => writeFile(filePath(imageId, size), data)));
  } catch (error) {
    await deleteImage(imageId);
    throw error;
  }
  return imageId;
}

export function readImage(imageId: string, size: ImageSize) {
  return readFile(filePath(imageId, size));
}

/** Een achtergebleven bestand is onschuldig, dus een fout hier mag het opslaan niet laten mislukken. */
export async function deleteImage(imageId: string) {
  const results = await Promise.allSettled((Object.keys(sizes) as ImageSize[]).map((size) => rm(filePath(imageId, size), { force: true })));
  for (const result of results) if (result.status === "rejected") console.error("Afbeelding verwijderen mislukt", result.reason);
}
