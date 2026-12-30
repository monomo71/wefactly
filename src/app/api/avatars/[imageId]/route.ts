import { and, eq, inArray, or } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { member, user } from "@/db/schema";
import { readImage } from "@/lib/images";
import { getCurrentOrganization, getReadySession } from "@/lib/session";

/** Profielfoto, alleen voor de gebruiker zelf en voor wie in dezelfde organisatie zit. */
export async function GET(_request: Request, { params }: { params: Promise<{ imageId: string }> }) {
  const notFound = new Response(null, { status: 404 });
  const session = await getReadySession();
  const imageId = z.uuid().safeParse((await params).imageId);
  if (!session || !imageId.success) return notFound;

  // Een beheerder van weFactly ziet ook de gebruikers van het bedrijf waar die is ingelogd.
  const { organization } = session.user.role === "admin" ? await getCurrentOrganization() : { organization: null };
  const visited = organization?.visit ? organization.id : null;
  const ownOrganizations = db.select({ id: member.organizationId }).from(member).where(eq(member.userId, session.user.id));
  const colleagues = db.select({ id: member.userId }).from(member).where(or(inArray(member.organizationId, ownOrganizations), visited ? eq(member.organizationId, visited) : undefined));
  const [allowed] = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.avatarId, imageId.data), or(eq(user.id, session.user.id), inArray(user.id, colleagues))));
  if (!allowed) return notFound;

  try {
    return new Response(new Uint8Array(await readImage("avatar", imageId.data, "groot")), {
      headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return notFound;
    throw error;
  }
}
