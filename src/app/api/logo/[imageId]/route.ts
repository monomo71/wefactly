import { z } from "zod";

import { readImage } from "@/lib/images";
import { requireOrganization } from "@/lib/session";
import { getSettings } from "@/lib/settings";

/** Het huidige logo van de eigen organisatie. */
export async function GET(_request: Request, { params }: { params: Promise<{ imageId: string }> }) {
  const { organization } = await requireOrganization();
  const imageId = z.uuid().safeParse((await params).imageId);
  const { logoId } = await getSettings(organization);
  if (!imageId.success || imageId.data !== logoId) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(await readImage("logo", logoId, "groot")), {
    headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
