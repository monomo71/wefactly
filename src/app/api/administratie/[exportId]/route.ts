import { Readable } from "node:stream";
import { z } from "zod";

import { claimExport, exportFileName, findExport, streamExport } from "@/lib/export/service";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization, requirePlatformAdmin } from "@/lib/session";

const refuse = (message: string, status = 404) => new Response(message, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
const GONE = "Deze download is verlopen of al gebruikt. Start hem opnieuw in weFactly.";

async function* resume(first: IteratorResult<Uint8Array>, rest: AsyncGenerator<Uint8Array>) {
  if (first.done) return;
  try {
    yield first.value;
    yield* rest;
  } finally {
    // Ook als de browser al afbreekt bij het eerste stuk, moet de download worden afgesloten.
    await rest.return(undefined);
  }
}

/** Haalt een download op die net daarvoor met het wachtwoord is gestart. */
export async function GET(_: Request, { params }: { params: Promise<{ exportId: string }> }) {
  const id = z.uuid().safeParse((await params).exportId);
  const found = id.success ? await findExport(id.data) : null;
  if (!found) return refuse(GONE);

  // De rechten worden opnieuw gecontroleerd, want die kunnen intussen zijn ingetrokken.
  let userId: string;
  if (found.row.byPlatform) {
    userId = (await requirePlatformAdmin()).user.id;
  } else {
    const { user, organization } = await requireOrganization({ allowClosing: true });
    if (organization.id !== found.organization.id || !canManageOrganization(organization.role)) return refuse(GONE);
    userId = user.id;
  }
  if (!(await claimExport(found.row.id, userId))) return refuse(GONE);

  const chunks = streamExport(found.row, found.organization);
  let first: IteratorResult<Uint8Array>;
  try {
    // Het Excel-bestand komt eerst. Lukt dat niet, dan kan er nog een gewone melding komen in plaats van een half bestand.
    first = await chunks.next();
  } catch (error) {
    console.error("Administratie downloaden mislukt", error);
    return refuse("De administratie kon niet worden gemaakt. Probeer het later opnieuw.", 500);
  }
  const stream = Readable.from(resume(first, chunks), { objectMode: false, highWaterMark: 256 * 1024 });
  stream.on("error", (error) => console.error("Administratie downloaden mislukt", error));
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${exportFileName(found.row, found.organization.name)}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      // Anders wacht een tussenliggende server tot het hele bestand klaar is.
      "x-accel-buffering": "no",
    },
  });
}
