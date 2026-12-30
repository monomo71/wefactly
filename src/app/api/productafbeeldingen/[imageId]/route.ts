import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { product } from "@/db/schema";
import { readImage } from "@/lib/images";
import { getCurrentOrganization, getReadySession } from "@/lib/session";

/** Afbeelding van een product, alleen voor leden van de organisatie. */
export async function GET(request: Request, { params }: { params: Promise<{ imageId: string }> }) {
  const notFound = new Response(null, { status: 404 });
  const session = await getReadySession();
  const imageId = z.uuid().safeParse((await params).imageId);
  if (!session || !imageId.success) return notFound;

  const { organization } = await getCurrentOrganization();
  if (!organization || organization.restriction?.kind === "blocked" || organization.restriction?.kind === "closing") return notFound;
  const [allowed] = await db
    .select({ id: product.id })
    .from(product)
    .where(and(eq(product.imageId, imageId.data), eq(product.organizationId, organization.id)));
  if (!allowed) return notFound;

  const size = new URL(request.url).searchParams.get("formaat") === "klein" ? "klein" : "groot";
  try {
    const image = await readImage("producten", imageId.data, size);
    return new Response(new Uint8Array(image), {
      headers: {
        "Content-Type": "image/webp",
        // Een nieuwe afbeelding krijgt een nieuw adres, dus de browser mag deze bewaren.
        "Cache-Control": "private, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return notFound;
    throw error;
  }
}
