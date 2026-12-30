import "server-only";

import { and, desc, eq, isNull } from "drizzle-orm";

import { db, type Reader } from "@/db";
import { member, organization, organizationRestriction, user } from "@/db/schema";
import type { Access, Restriction } from "@/lib/access";
import { sendAccessMail } from "@/lib/mail/platform";

/** Pauzeren, blokkeren en weer openen van een bedrijf door de beheerder van weFactly. */

const active = (organizationId: string) => and(eq(organizationRestriction.organizationId, organizationId), isNull(organizationRestriction.endedAt));

export async function getRestriction(organizationId: string): Promise<Restriction | null> {
  const [row] = await db.select({ kind: organizationRestriction.kind, reason: organizationRestriction.reason }).from(organizationRestriction).where(active(organizationId));
  return row ?? null;
}

export const listRestrictions = (organizationId: string) =>
  db.select().from(organizationRestriction).where(eq(organizationRestriction.organizationId, organizationId)).orderBy(desc(organizationRestriction.startedAt)).limit(20);

/** Een gepauzeerd of geblokkeerd bedrijf waarvan iemand eigenaar is. Diegene kan dan geen nieuw bedrijf beginnen. */
export async function getRestrictedOwnership(userId: string) {
  const [row] = await db
    .select({ name: organization.name, kind: organizationRestriction.kind })
    .from(member)
    .innerJoin(organization, eq(organization.id, member.organizationId))
    .innerJoin(organizationRestriction, and(eq(organizationRestriction.organizationId, organization.id), isNull(organizationRestriction.endedAt)))
    .where(and(eq(member.userId, userId), eq(member.role, "owner")))
    .limit(1);
  return row ?? null;
}

/** Wie bericht krijgt over het bedrijf. */
export const getOwners = (organizationId: string, from: Reader = db) =>
  from
    .select({ name: user.name, email: user.email })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(and(eq(member.organizationId, organizationId), eq(member.role, "owner")));

/** `mail` zegt of de eigenaars bericht hebben gekregen. */
export type AccessResult = { ok: true; mail: "none" | "sent" | "failed" } | { ok: false; message: string };

export async function setAccess(organizationId: string, access: Access, reason: string, by: string): Promise<AccessResult> {
  const result = await db.transaction(async (tx) => {
    // Vergrendeld, zodat twee beheerders elkaar niet in de weg zitten.
    const [found] = await tx.select({ name: organization.name }).from(organization).where(eq(organization.id, organizationId)).for("update");
    if (!found) return null;
    const [current] = await tx.select().from(organizationRestriction).where(active(organizationId));
    if (current?.kind === "closing") return { name: found.name, isChanged: false, isClosing: true };
    const isSame = access === "open" ? !current : current?.kind === access && current.reason === reason;
    if (isSame) return { name: found.name, isChanged: false };
    if (current) await tx.update(organizationRestriction).set({ endedAt: new Date(), endedByName: by }).where(eq(organizationRestriction.id, current.id));
    if (access !== "open") await tx.insert(organizationRestriction).values({ organizationId, kind: access, reason, startedByName: by });
    return { name: found.name, isChanged: true };
  });
  if (!result) return { ok: false, message: "Dit bedrijf bestaat niet meer." };
  if ("isClosing" in result) return { ok: false, message: "Dit bedrijf wordt verwijderd. Draai dat eerst terug." };
  if (!result.isChanged) return { ok: true, mail: "none" };

  const owners = await getOwners(organizationId);
  let isSent = owners.length > 0;
  for (const owner of owners) isSent = (await sendAccessMail(owner, access, { organisatie: result.name, reden: reason })) && isSent;
  return { ok: true, mail: isSent ? "sent" : "failed" };
}
