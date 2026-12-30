import { z } from "zod";

import { readImage } from "@/lib/images";

/** Afbeelding van de openbare website. Voor iedereen, want het adres is niet te raden zolang de pagina niet online staat. */
export async function GET(_request: Request, { params }: { params: Promise<{ imageId: string }> }) {
  const imageId = z.uuid().safeParse((await params).imageId);
  if (!imageId.success) return new Response(null, { status: 404 });
  try {
    return new Response(new Uint8Array(await readImage("website", imageId.data, "groot")), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return new Response(null, { status: 404 });
    throw error;
  }
}
