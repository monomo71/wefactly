import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { after } from "next/server";
import { and, asc, eq, isNull, lt, or } from "drizzle-orm";

import { db } from "@/db";
import { member, organization, organizationRestriction } from "@/db/schema";
import type { Restriction, Viewing } from "@/lib/access";
import { auth } from "@/lib/auth";
import { isVerificationRequired } from "@/lib/mail/account";
import { endVisit, findVisit, PLATFORM_NAME } from "@/lib/visits";

/** Wie er is ingelogd, ook als diegene nog iets moet afmaken. Gebruik buiten de inlogpagina's requireSession of getReadySession. */
export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/inloggen");
  if (await mustVerify(session.user)) redirect("/bevestigen");
  if (!session.user.twoFactorEnabled) redirect("/beveiligen");
  return session;
}

/** Voor adressen die een bestand of antwoord geven: null als iemand niet helemaal is ingelogd. */
export async function getReadySession() {
  const session = await getSession();
  return session?.user.twoFactorEnabled && !(await mustVerify(session.user)) ? session : null;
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

export type CurrentOrganization = {
  id: string;
  name: string;
  role: string;
  restriction: Restriction | Viewing | null;
  /** Gevuld als een beheerder van weFactly bij dit bedrijf is ingelogd en er zelf geen gebruiker van is. */
  visit: { canEdit: boolean; expiresAt: Date } | null;
};

const getVisit = cache(findVisit);

/** Het bedrijf waarin de gebruiker werkt, ook als dat is geblokkeerd. */
export async function getCurrentOrganization() {
  const { user, session } = await requireSession();
  const visit = user.role === "admin" ? await getVisit(session.id) : null;
  if (visit) {
    // Niet stilletjes terug naar het eigen bedrijf, anders komt een open formulier op de verkeerde plek terecht.
    if (visit.isExpired) redirect("/beheer");
    const { canEdit, expiresAt } = visit;
    const restriction = visit.restriction ?? (canEdit ? null : { kind: "viewing" as const, reason: "" });
    const visited: CurrentOrganization = { ...visit.organization, role: "owner", restriction, visit: { canEdit, expiresAt } };
    return { user, organization: visited, organizations: [], membership: null };
  }
  const organizations = await getMemberships(user.id);
  const current =
    organizations.find((item) => item.id === session.activeOrganizationId) ?? organizations.find((item) => !item.restriction || item.restriction.kind === "paused") ?? organizations[0];
  const found: CurrentOrganization | null = current ? { id: current.id, name: current.name, role: current.role, restriction: current.restriction, visit: null } : null;
  return { user, organization: found, organizations, membership: current ?? null };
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
 * Is het bedrijf gepauzeerd, of kijkt een beheerder van weFactly alleen mee, dan staat dat in `organization.restriction`.
 * Elke actie die iets wijzigt of verstuurt geeft dan `refused(organization.restriction)` terug.
 * Bij een bezoek is `user` de beheerder zelf, met de naam die het bedrijf te zien krijgt.
 * Zet `isBackground` op true voor wat de browser uit zichzelf opvraagt; dat telt niet als activiteit.
 * Een bedrijf dat wordt verwijderd kan alleen nog bij het downloaden van de administratie, met `allowClosing`.
 */
export async function requireOrganization({ isBackground = false, allowClosing = false } = {}) {
  const { user, organization: current, organizations, membership } = await getCurrentOrganization();
  if (!current) redirect("/welkom");
  if (current.visit) return { user: { ...user, name: PLATFORM_NAME }, organization: current, organizations };
  if (current.restriction?.kind === "blocked") redirect("/geblokkeerd");
  if (current.restriction?.kind === "closing" && !allowClosing) redirect("/afsluiten");
  if (!isBackground && membership) trackActivity(membership);
  return { user, organization: current, organizations };
}

/** Beheerder van heel weFactly. Anderen krijgen een 404, zodat de beheeromgeving niet opvalt. */
export async function requirePlatformAdmin() {
  const { user, session } = await requireSession();
  if (user.role !== "admin") notFound();
  await endVisit(session.id, { onlyExpired: true });
  return { user, session };
}
