import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";

import { db } from "@/db";
import { member, organization } from "@/db/schema";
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

const getMemberships = cache((userId: string) =>
  db
    .select({ id: organization.id, name: organization.name, role: member.role })
    .from(member)
    .innerJoin(organization, eq(member.organizationId, organization.id))
    .where(eq(member.userId, userId))
    .orderBy(asc(member.createdAt)),
);

/**
 * De organisatie waarin de gebruiker nu werkt. Gebruik dit in elke pagina en actie met bedrijfsdata,
 * en filter elke query op `organization.id`. Het lidmaatschap wordt steeds opnieuw gecontroleerd.
 */
export async function requireOrganization() {
  const { user, session } = await requireSession();
  const organizations = await getMemberships(user.id);
  const current = organizations.find((item) => item.id === session.activeOrganizationId) ?? organizations[0];
  if (!current) redirect("/welkom");
  return { user, organization: current, organizations };
}

/** Beheerder van heel weFactly. Anderen krijgen een 404, zodat de beheeromgeving niet opvalt. */
export async function requirePlatformAdmin() {
  const { user } = await requireSession();
  if (user.role !== "admin") notFound();
  return { user };
}
