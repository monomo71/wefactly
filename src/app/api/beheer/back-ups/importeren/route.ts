import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebStream } from "node:stream/web";

import { BackupError, toBackupMessage } from "@/lib/backups/error";
import { importBackup } from "@/lib/backups/service";
import { isPasswordConfirmed } from "@/lib/confirm-password";
import { requirePlatformAdmin } from "@/lib/session";

const refuse = (message: string, status: number) => Response.json({ message }, { status });

/** Ontvangt een back-up als los bestand. Het gaat direct naar de schijf, dus de grootte maakt niet uit. */
export async function POST(request: Request) {
  const { user } = await requirePlatformAdmin();
  if (!(await isPasswordConfirmed())) return refuse("Vul eerst je wachtwoord in.", 403);
  const { body } = request;
  if (!body) return refuse("Kies een bestand.", 400);
  try {
    await importBackup(user.name, (target) => pipeline(Readable.fromWeb(body as WebStream), createWriteStream(target, { mode: 0o600 })));
    return Response.json({ ok: true });
  } catch (error) {
    return refuse(toBackupMessage(error), error instanceof BackupError ? 409 : 500);
  }
}
