import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { after } from "next/server";
import { and, asc, eq, isNull, lt, or } from "drizzle-orm";

import { db } from "@/db";
import { member, organization, organizationRestriction } from "@/db/schema";
import { auth } from "@/lib/auth";
import { isVerificationRequired } from "@/lib/mail/account";

export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/inloggen");
  if (await mustVerify(session.user)) redirect("/bevestigen");
  return session;
}

/** Een beheerder van weFactly kan altijd verder, ook als de mail verkeerd is ingesteld. */
export async function mustVerify(user: { emailVerified: boolean; role?: string | null }) {
  return !user.emailVerified && user.role !== "admin" && (await isVerificationRequired());
}

const getMemberships = cache(async (userId: string) => {
  const rows = await db
    .select({ kind: organizationRestriction.kind, reason: organizationRestriction.reason, id: organization.id, name: organization.name, role: member.role, memberId: member.id, lastActiveAt: member.lastActiveAt })
    .from(member)
    .innerJoin(organization, eq(member.organizationId, organization.id))
    .leftJoin(organizationRestriction, and(eq(organizationRestriction.organizationId, organization.id), isNull(organizationRestriction.endedAt)))
    .where(eq(member.userId, userId))
    .orderBy(asc(member.createdAt));
  return rows.map(({ kind, reason, ...item }) => ({ ...item, restriction: kind && reason ? { kind, reason } : null }));
});

/** Het bedrijf waarin de gebruiker werkt, ook als dat is geblokkeerd. */
export async function getCurrentOrganization() {
  const { user, session } = await requireSession();
  const organizations = await getMemberships(user.id);
  const current =
    organizations.find((item) => item.id === session.activeOrganizationId) ?? organizations.find((item) => !item.restriction || item.restriction.kind === "paused") ?? organizations[0];
  return { user, organization: current ?? null, organizations };
}

const ACTIVITY_MS = 60 * 60 * 1000;

/** Legt vast dat iemand bezig is. Hoogstens één keer per uur, zodat niet elke klik iets opslaat. */
function trackActivity({ memberId, lastActiveAt }: { memberId: string; lastActiveAt: Date | null }) {
  const before = new Date(Date.now() - ACTIVITY_MS);
  if (lastActiveAt && lastActiveAt > before) return;
  after(async () => {
    await db.update(member).set({ lastActiveAt: new Date() }).where(and(eq(member.id, memberId), or(isNull(member.lastActiveAt), lt(member.lastActiveAt, before))));
  });
}

/**
 * De organisatie waarin de gebruiker nu werkt. Gebruik dit in elke pagina en actie met bedrijfsdata,
 * en filter elke query op `organization.id`. Het lidmaatschap wordt steeds opnieuw gecontroleerd.
 * Is het bedrijf gepauzeerd, dan staat dat in `organization.restriction`. Elke actie die iets wijzigt of verstuurt geeft dan `paused` terug.
 * Zet `isBackground` op true voor wat de browser uit zichzelf opvraagt; dat telt niet als activiteit.
 * Een bedrijf dat wordt verwijderd kan alleen nog bij het downloaden van de administratie, met `allowClosing`.
 */
export async function requireOrganization({ isBackground = false, allowClosing = false } = {}) {
  const { user, organization: current, organizations } = await getCurrentOrganization();
  if (!current) redirect("/welkom");
  if (current.restriction?.kind === "blocked") redirect("/geblokkeerd");
  if (current.restriction?.kind === "closing" && !allowClosing) redirect("/afsluiten");
  if (!isBackground) trackActivity(current);
  return { user, organization: current, organizations };
}

/** Beheerder van heel weFactly. Anderen krijgen een 404, zodat de beheeromgeving niet opvalt. */
export async function requirePlatformAdmin() {
  const { user } = await requireSession();
  if (user.role !== "admin") notFound();
  return { user };
}
