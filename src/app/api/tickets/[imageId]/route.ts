import { z } from "zod";

import { readImage } from "@/lib/images";
import { getCurrentOrganization, getReadySession } from "@/lib/session";
import { canSeeTicketImage } from "@/lib/ticket-store";
import { scopeOf } from "@/lib/ticket-scope";

/** Schermafbeelding bij een ticket, voor de beheerder van weFactly en voor wie het ticket mag zien. */
export async function GET(_request: Request, { params }: { params: Promise<{ imageId: string }> }) {
  const notFound = new Response(null, { status: 404 });
  const session = await getReadySession();
  const imageId = z.uuid().safeParse((await params).imageId);
  if (!session || !imageId.success) return notFound;
  if (session.user.role !== "admin") {
    const { user, organization } = await getCurrentOrganization();
    if (!organization || !(await canSeeTicketImage(imageId.data, scopeOf(organization, user.id)))) return notFound;
  } else if (!(await canSeeTicketImage(imageId.data, null))) return notFound;

  try {
    return new Response(new Uint8Array(await readImage("tickets", imageId.data, "groot")), {
      headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return notFound;
    throw error;
  }
}
