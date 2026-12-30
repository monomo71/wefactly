import "server-only";

import { APIError } from "better-auth/api";
import { and, eq, gt, sql } from "drizzle-orm";

import { db } from "@/db";
import { invitation, user } from "@/db/schema";
import { getPlatformSettings } from "@/lib/mail/account";

/** Of iedereen een account mag maken. Op een lege weFactly altijd, anders kan er nooit een beheerder komen. */
export async function isRegistrationOpen() {
  if ((await getPlatformSettings()).registrationOpen) return true;
  const [first] = await db.select({ id: user.id }).from(user).limit(1);
  return !first;
}

const isValid = () => and(eq(invitation.status, "pending"), gt(invitation.expiresAt, new Date()));

/** Het e-mailadres van een uitnodiging die nog geldig is. */
export async function getInvitedEmail(invitationId: string | undefined) {
  if (!invitationId) return null;
  const [invite] = await db.select({ email: invitation.email }).from(invitation).where(and(eq(invitation.id, invitationId), isValid())).limit(1);
  return invite?.email ?? null;
}

/** De pagina verbergt het formulier al, maar iedereen kan de pagina overslaan. */
export async function checkRegistration({ path, body }: { path: string; body?: unknown }) {
  if (path !== "/sign-up/email" || (await isRegistrationOpen())) return;
  const email = String((body as { email?: unknown } | undefined)?.email ?? "").trim().toLowerCase();
  const [invite] = await db.select({ id: invitation.id }).from(invitation).where(and(eq(sql`lower(${invitation.email})`, email), isValid())).limit(1);
  if (!invite) throw new APIError("FORBIDDEN", { code: "REGISTRATION_CLOSED", message: "Registreren kan nu niet." });
}
