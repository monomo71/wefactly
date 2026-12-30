"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { user as userTable } from "@/db/schema";
import { auth } from "@/lib/auth";
import { type FieldErrors, fieldErrors, type FormResult } from "@/lib/form-result";
import { IMAGE_ERROR } from "@/lib/image-rules";
import { deleteImage, storeImage } from "@/lib/images";
import { sendPasswordChangedMail } from "@/lib/mail/platform";
import { requireSession } from "@/lib/session";

const accountSchema = z.object({ name: z.string().trim().min(2, "Vul je naam in.").max(100, "Gebruik maximaal 100 tekens.") });

function checkPassword(current: string, next: string, repeat: string): FieldErrors {
  if (!current && !next && !repeat) return {};
  const errors: FieldErrors = {};
  if (!current) errors.currentPassword = "Vul je huidige wachtwoord in.";
  if (next.length < 10) errors.newPassword = "Gebruik minimaal 10 tekens.";
  else if (next.length > 128) errors.newPassword = "Gebruik maximaal 128 tekens.";
  else if (next !== repeat) errors.repeatPassword = "De wachtwoorden zijn niet gelijk.";
  return errors;
}

/** Naam, profielfoto en wachtwoord van de ingelogde gebruiker zelf. */
export async function saveAccount(data: FormData): Promise<FormResult> {
  const { user } = await requireSession();
  const text = (name: string) => String(data.get(name) ?? "");
  const parsed = accountSchema.safeParse({ name: text("name") });
  const newPassword = text("newPassword");
  const errors = { ...(parsed.success ? {} : fieldErrors(parsed.error)), ...checkPassword(text("currentPassword"), newPassword, text("repeatPassword")) };
  if (!parsed.success || Object.keys(errors).length > 0) return { ok: false, errors };

  const upload = data.get("avatar");
  const hasUpload = upload instanceof File && upload.size > 0;
  const avatarId = hasUpload ? await storeImage("avatar", upload) : null;
  if (hasUpload && !avatarId) return { ok: false, errors: { avatar: IMAGE_ERROR } };

  if (newPassword) {
    try {
      // Andere apparaten worden uitgelogd, dit apparaat blijft ingelogd.
      await auth.api.changePassword({
        headers: await headers(),
        body: { currentPassword: text("currentPassword"), newPassword, revokeOtherSessions: true },
      });
    } catch (error) {
      if (avatarId) await deleteImage("avatar", avatarId);
      if (!(error instanceof APIError)) throw error;
      if (error.body?.code === "INVALID_PASSWORD") return { ok: false, errors: { currentPassword: "Dit wachtwoord klopt niet." } };
      return { ok: false, message: "Het wachtwoord wijzigen lukte niet. Probeer het opnieuw." };
    }
  }

  const changesAvatar = hasUpload || data.has("avatarRemoved");
  await db
    .update(userTable)
    .set({ name: parsed.data.name, ...(changesAvatar ? { avatarId } : {}) })
    .where(eq(userTable.id, user.id));
  if (changesAvatar && user.avatarId) await deleteImage("avatar", user.avatarId);
  if (newPassword) after(() => sendPasswordChangedMail(user));
  revalidatePath("/", "layout");
  return { ok: true };
}
