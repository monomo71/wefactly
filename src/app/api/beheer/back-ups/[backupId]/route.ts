import { open } from "node:fs/promises";
import { Readable } from "node:stream";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { backup } from "@/db/schema";
import { toBackupMessage } from "@/lib/backups/error";
import { withBackupFile } from "@/lib/backups/service";
import { isPasswordConfirmed } from "@/lib/confirm-password";
import { requirePlatformAdmin } from "@/lib/session";

const refuse = (message: string, status: number) => new Response(message, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

/** Downloadt een back-up. Daar staan de gegevens van alle bedrijven in, dus alleen net na het invullen van het wachtwoord. */
export async function GET(_: Request, { params }: { params: Promise<{ backupId: string }> }) {
  await requirePlatformAdmin();
  if (!(await isPasswordConfirmed())) return refuse("Vul eerst je wachtwoord in.", 403);
  const { backupId } = await params;
  const [row] = z.uuid().safeParse(backupId).success ? await db.select().from(backup).where(eq(backup.id, backupId)) : [];
  if (!row || row.status === "running") return refuse("Deze back-up bestaat niet of is nog bezig.", 404);
  try {
    return await withBackupFile(row, async (file) => {
      // Het bestand is al open als een tijdelijke kopie uit de opslag wordt opgeruimd, en blijft daardoor leesbaar.
      const handle = await open(file);
      const { size } = await handle.stat();
      const stream = handle.createReadStream();
      return new Response(Readable.toWeb(stream) as ReadableStream, {
        headers: {
          "content-type": "application/x-tar",
          "content-length": String(size),
          "content-disposition": `attachment; filename="${row.fileName}"`,
          "cache-control": "private, no-store",
          "x-content-type-options": "nosniff",
        },
      });
    });
  } catch (error) {
    return refuse(toBackupMessage(error), 500);
  }
}
