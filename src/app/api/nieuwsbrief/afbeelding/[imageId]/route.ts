import { z } from "zod";

import { readMailImage } from "@/lib/newsletter-mail";

/** Afbeelding in een nieuwsbrief, als JPG. Voor iedereen, want de lezer is niet ingelogd en het adres is niet te raden. */
export async function GET(_request: Request, { params }: { params: Promise<{ imageId: string }> }) {
  const imageId = z.uuid().safeParse((await params).imageId);
  const image = imageId.success ? await readMailImage(imageId.data).catch((error: NodeJS.ErrnoException) => { if (error.code === "ENOENT") return null; throw error; }) : null;
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
}
