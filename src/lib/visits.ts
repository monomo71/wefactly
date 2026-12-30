import "server-only";

import { and, desc, eq, exists, gt, isNull, lte } from "drizzle-orm";

import { db } from "@/db";
import { notification, organization, organizationRestriction, platformVisit, session } from "@/db/schema";

/**
 * Een beheerder van weFactly logt in bij een bedrijf om mee te kijken. Dat gaat met het eigen account van de beheerder:
 * zo is altijd te zien wie iets deed, en blijven persoonlijke accounts van het bedrijf dicht.
 */

const VISIT_MS = 60 * 60 * 1000;
/** Zo staat een beheerder van weFactly bij het bedrijf vermeld. */
export const PLATFORM_NAME = "Beheer van weFactly";

const isOpen = isNull(platformVisit.endedAt);

/** Het bezoek van deze sessie. `isExpired` zegt dat de tijd voorbij is. */
export async function findVisit(sessionId: string) {
  const [row] = await db
    .select({
      id: platformVisit.id,
      canEdit: platformVisit.canEdit,
      expiresAt: platformVisit.expiresAt,
      organization: { id: organization.id, name: organization.name },
      kind: organizationRestriction.kind,
      reason: organizationRestriction.reason,
    })
    .from(platformVisit)
    .innerJoin(organization, eq(organization.id, platformVisit.organizationId))
    .leftJoin(organizationRestriction, and(eq(organizationRestriction.organizationId, organization.id), isNull(organizationRestriction.endedAt)))
    .where(and(eq(platformVisit.sessionId, sessionId), isOpen))
    .orderBy(desc(platformVisit.startedAt))
    .limit(1);
  if (!row) return null;
  const { kind, reason, ...visit } = row;
  return { ...visit, isExpired: visit.expiresAt <= new Date(), restriction: kind && reason ? { kind, reason } : null };
}

/** Het bezoek dat nu bij een bedrijf bezig is. Na uitloggen van de beheerder is het voorbij. */
export async function getOpenVisit(organizationId: string) {
  const now = new Date();
  const [row] = await db
    .select({ id: platformVisit.id, reason: platformVisit.reason, canEdit: platformVisit.canEdit, startedAt: platformVisit.startedAt })
    .from(platformVisit)
    .where(
      and(
        eq(platformVisit.organizationId, organizationId),
        isOpen,
        gt(platformVisit.expiresAt, now),
        exists(db.select({ id: session.id }).from(session).where(and(eq(session.id, platformVisit.sessionId), gt(session.expiresAt, now)))),
      ),
    )
    .orderBy(desc(platformVisit.startedAt))
    .limit(1);
  return row ?? null;
}

export const listVisits = (organizationId: string) =>
  db
    .select({ id: platformVisit.id, adminName: platformVisit.adminName, reason: platformVisit.reason, canEdit: platformVisit.canEdit, startedAt: platformVisit.startedAt })
    .from(platformVisit)
    .where(eq(platformVisit.organizationId, organizationId))
    .orderBy(desc(platformVisit.startedAt))
    .limit(20);

type NewVisit = { organizationId: string; sessionId: string; admin: { id: string; name: string }; reason: string; canEdit: boolean };

/** Geeft false als het bedrijf niet meer bestaat. */
export async function startVisit({ organizationId, sessionId, admin, reason, canEdit }: NewVisit) {
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ id: organization.id }).from(organization).where(eq(organization.id, organizationId)).for("key share");
    if (!found) return false;
    await tx.update(platformVisit).set({ endedAt: new Date() }).where(and(eq(platformVisit.sessionId, sessionId), isOpen));
    const [created] = await tx
      .insert(platformVisit)
      .values({ organizationId, sessionId, adminId: admin.id, adminName: admin.name, reason, canEdit, expiresAt: new Date(Date.now() + VISIT_MS) })
      .returning({ id: platformVisit.id });
    await tx.insert(notification).values({
      organizationId,
      kind: "platform_visit",
      subjectKey: created.id,
      title: "Een beheerder van weFactly heeft ingelogd bij je bedrijf",
      body: `${reason}\n${canEdit ? "De beheerder kon ook iets wijzigen." : "De beheerder kon alleen bekijken."}`,
      href: "/instellingen/gebruikers",
      actorId: admin.id,
    });
    return true;
  });
}

export async function endVisit(sessionId: string, { onlyExpired = false } = {}) {
  await db
    .update(platformVisit)
    .set({ endedAt: new Date() })
    .where(and(eq(platformVisit.sessionId, sessionId), isOpen, onlyExpired ? lte(platformVisit.expiresAt, new Date()) : undefined));
}
