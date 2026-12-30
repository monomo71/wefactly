import "server-only";

import { and, eq, like } from "drizzle-orm";

import { db } from "@/db";
import { member, session, twoFactor, user, verification } from "@/db/schema";
import type { FormResult } from "@/lib/form-result";
import { sendTwoFactorMail } from "@/lib/mail/platform";

/** Haalt de tweede stap van een gebruiker weg en logt diegene overal uit. Bij de volgende keer inloggen stelt die hem opnieuw in. */
export async function resetTwoFactor(organizationId: string, userId: string): Promise<FormResult> {
  const [found] = await db.select({ id: user.id, name: user.name, email: user.email, role: user.role }).from(member).innerJoin(user, eq(user.id, member.userId)).where(and(eq(member.organizationId, organizationId), eq(member.userId, userId)));
  if (!found) return { ok: false, message: "Deze gebruiker hoort niet meer bij dit bedrijf." };
  if (found.role === "admin") return { ok: false, message: "Dit is een beheerder van weFactly. Dat kan alleen op de server, met npm run inloggen:herstel." };
  await db.transaction(async (tx) => {
    await tx.update(user).set({ twoFactorEnabled: false }).where(eq(user.id, found.id));
    await tx.delete(twoFactor).where(eq(twoFactor.userId, found.id));
    await tx.delete(session).where(eq(session.userId, found.id));
    // Apparaten waarop de tweede stap 30 dagen werd overgeslagen.
    await tx.delete(verification).where(and(eq(verification.value, found.id), like(verification.identifier, "trust-device-%")));
  });
  await sendTwoFactorMail(found, "De beheerder van weFactly heeft je inloggen in twee stappen hersteld. Log in met je wachtwoord en stel je app opnieuw in.");
  return { ok: true };
}
