import "server-only";

import { rm } from "node:fs/promises";
import { and, desc, eq, isNotNull, isNull, lt } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";

import { db } from "@/db";
import { organization, organizationDeletion, organizationRestriction, user } from "@/db/schema";
import { databaseName, withClient } from "@/lib/backups/postgres";
import { getBackupSettings } from "@/lib/backups/service";
import { revokeMandate } from "@/lib/billing/subscriptions";
import { addDays, currentHour, formatDate, today } from "@/lib/dates";
import { sendDeletedMail, sendDeletionCanceledMail, sendDeletionMail, sendDeletionReadyMail, sendDeletionReminderMail } from "@/lib/mail/platform";
import { findOrphans, purgeRows } from "@/lib/purge";
import { getOwners } from "@/lib/restrictions";
import { storagePath } from "@/lib/storage";

/** Een bedrijf verwijderen in stappen: aankondigen, herinneren en pas na de einddatum met de hand verwijderen. */

/** Dagen vooraf waarop de eigenaars een herinnering krijgen. */
const REMINDER_DAYS = [14, 7, 1];
const REMINDER_HOUR = 9;

const isOpen = and(isNull(organizationDeletion.canceledAt), isNull(organizationDeletion.deletedAt));
const openFor = (organizationId: string) => and(eq(organizationDeletion.organizationId, organizationId), isOpen);

export type DeletionResult = { ok: true; mail: "sent" | "failed" } | { ok: false; message: string };
const GONE: DeletionResult = { ok: false, message: "Dit bedrijf bestaat niet meer." };
const NOT_OPEN: DeletionResult = { ok: false, message: "Dit bedrijf wordt niet verwijderd. Vernieuw de pagina." };

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** Verstuurt een mail aan elke eigenaar. "sent" als het bij iedereen lukte. */
async function mailAll(people: { name: string; email: string }[], send: (person: { name: string; email: string }) => Promise<boolean>) {
  let sent = 0;
  for (const person of people) if (await send(person)) sent++;
  return { any: sent > 0, result: sent > 0 && sent === people.length ? ("sent" as const) : ("failed" as const) };
}

export async function getOpenDeletion(organizationId: string) {
  const [row] = await db.select().from(organizationDeletion).where(openFor(organizationId));
  return row ?? null;
}

/** Accounts die mee verdwijnen als de beheerder daarvoor kiest. */
export async function listOrphans(organizationId: string) {
  return withClient(databaseName(), (client) => findOrphans(client, organizationId));
}

export const listDeleted = () => db.select().from(organizationDeletion).where(isNotNull(organizationDeletion.deletedAt)).orderBy(desc(organizationDeletion.deletedAt)).limit(50);

export async function announceDeletion(organizationId: string, deleteOn: string, reason: string, by: string): Promise<DeletionResult> {
  const days = daysBetween(today(), deleteOn);
  const name = await db.transaction(async (tx) => {
    const [found] = await tx.select({ name: organization.name }).from(organization).where(eq(organization.id, organizationId)).for("update");
    if (!found) return null;
    const [open] = await tx.select({ id: organizationDeletion.id }).from(organizationDeletion).where(openFor(organizationId));
    if (open) return "";
    await tx.insert(organizationDeletion).values({
      organizationId,
      organizationName: found.name,
      reason,
      deleteOn,
      // De aankondiging telt als herinnering voor de momenten die al voorbij zijn.
      remindedDays: days <= 0 ? 0 : (REMINDER_DAYS.findLast((day) => day >= days) ?? null),
      announcedByName: by,
    });
    await tx.update(organizationRestriction).set({ endedAt: new Date(), endedByName: by }).where(and(eq(organizationRestriction.organizationId, organizationId), isNull(organizationRestriction.endedAt)));
    await tx.insert(organizationRestriction).values({ organizationId, kind: "closing", reason, startedByName: by });
    return found.name;
  });
  if (name === null) return GONE;
  if (name === "") return { ok: false, message: "Dit bedrijf wordt al verwijderd." };
  const values = { organisatie: name, reden: reason, einddatum: formatDate(deleteOn, "long") };
  return { ok: true, mail: (await mailAll(await getOwners(organizationId), (owner) => sendDeletionMail(owner, values))).result };
}

export async function cancelDeletion(organizationId: string, by: string): Promise<DeletionResult> {
  const row = await db.transaction(async (tx) => {
    await tx.select({ id: organization.id }).from(organization).where(eq(organization.id, organizationId)).for("update");
    const [canceled] = await tx.update(organizationDeletion).set({ canceledAt: new Date(), canceledByName: by }).where(openFor(organizationId)).returning();
    if (!canceled) return null;
    await tx.update(organizationRestriction).set({ endedAt: new Date(), endedByName: by }).where(and(eq(organizationRestriction.organizationId, organizationId), isNull(organizationRestriction.endedAt)));
    return canceled;
  });
  if (!row) return NOT_OPEN;
  return { ok: true, mail: (await mailAll(await getOwners(organizationId), (owner) => sendDeletionCanceledMail(owner, { organisatie: row.organizationName }))).result };
}

/** Hoe lang de gegevens nog in back-ups staan, als hele zin voor in de laatste mail. */
async function backupSentence(cleanBackups: boolean) {
  if (cleanBackups) return "We halen je gegevens ook uit onze back-ups. Dat is meestal binnen een dag klaar.";
  const { keepDaily, keepWeekly, keepMonthly } = await getBackupSettings();
  const period = keepMonthly > 0 ? `${keepMonthly} maand${keepMonthly === 1 ? "" : "en"}` : keepWeekly > 0 ? `${keepWeekly} we${keepWeekly === 1 ? "ek" : "ken"}` : `${keepDaily} dag${keepDaily === 1 ? "" : "en"}`;
  return `In onze back-ups kunnen je gegevens nog ongeveer ${period} staan. Daarna verdwijnen ze daar vanzelf.`;
}

/** Verwijdert een bedrijf echt. Kan pas vanaf de einddatum, en alleen zolang de aankondiging loopt. */
export async function deleteOrganization(organizationId: string, options: { removeUsers: boolean; cleanBackups: boolean }, by: string): Promise<DeletionResult> {
  const owners = await getOwners(organizationId);
  const pending = await getOpenDeletion(organizationId);
  // Na het verwijderen is niet meer bekend welke machtiging erbij hoorde.
  if (pending && pending.deleteOn <= today()) await revokeMandate(organizationId);
  const outcome = await withClient(databaseName(), async (client) => {
    const tx = drizzle(client);
    await client.query("begin");
    try {
      // Vergrendeld, zodat terugdraaien en verwijderen nooit door elkaar lopen.
      await client.query("select 1 from organization where id = $1 for update", [organizationId]);
      const [row] = await tx.select().from(organizationDeletion).where(openFor(organizationId)).for("update");
      if (!row || row.deleteOn > today()) {
        await client.query("rollback");
        return row ? "early" : null;
      }
      const userIds = options.removeUsers ? await findOrphans(client, organizationId) : [];
      const files = (await purgeRows(client, { organizationId, userIds })) ?? [];
      await tx
        .update(organizationDeletion)
        .set({ deletedAt: new Date(), deletedByName: by, reason: "", cleanBackups: options.cleanBackups, userIds: options.cleanBackups ? userIds : [] })
        .where(eq(organizationDeletion.id, row.id));
      await client.query("commit");
      return { name: row.organizationName, files };
    } catch (error) {
      await client.query("rollback").catch(() => {});
      throw error;
    }
  });
  if (outcome === null) return NOT_OPEN;
  if (outcome === "early") return { ok: false, message: "De einddatum is nog niet bereikt. Draai het verwijderen terug als je een andere datum wilt." };

  // De gegevens zijn weg, dus een bestand dat niet weg wil houdt de rest niet tegen.
  for (const name of outcome.files) await rm(storagePath(name), { force: true }).catch((error) => console.error("Bestand van een verwijderd bedrijf is blijven staan", name, error));
  const values = { organisatie: outcome.name, "back-upregel": await backupSentence(options.cleanBackups) };
  return { ok: true, mail: (await mailAll(owners, (owner) => sendDeletedMail(owner, values))).result };
}

/** Herinnert de eigenaars vóór de einddatum, en daarna één keer de beheerders. Draait mee met de automatische taken. */
export async function remindDeletions() {
  if (currentHour() < REMINDER_HOUR) return;
  const day = today();
  const rows = await db
    .select()
    .from(organizationDeletion)
    .where(and(isOpen, lt(organizationDeletion.deleteOn, addDays(day, Math.max(...REMINDER_DAYS) + 1))));
  for (const row of rows) {
    const days = daysBetween(day, row.deleteOn);
    const step = days <= 0 ? 0 : REMINDER_DAYS.findLast((item) => item >= days);
    if (step === undefined || (row.remindedDays !== null && row.remindedDays <= step)) continue;
    const isSame = row.remindedDays === null ? isNull(organizationDeletion.remindedDays) : eq(organizationDeletion.remindedDays, row.remindedDays);
    // Eerst vastleggen, zodat niemand dezelfde herinnering twee keer krijgt.
    const claimed = await db.update(organizationDeletion).set({ remindedDays: step }).where(and(eq(organizationDeletion.id, row.id), isOpen, isSame)).returning({ id: organizationDeletion.id });
    if (claimed.length === 0) continue;
    const values = { organisatie: row.organizationName, reden: row.reason, einddatum: formatDate(row.deleteOn, "long"), dagen: days === 1 ? "1 dag" : `${days} dagen` };
    const people = step === 0 ? await db.select({ name: user.name, email: user.email }).from(user).where(eq(user.role, "admin")) : await getOwners(row.organizationId);
    const { any } = await mailAll(people, (person) => (step === 0 ? sendDeletionReadyMail(person, values) : sendDeletionReminderMail(person, values)));
    if (!any) await db.update(organizationDeletion).set({ remindedDays: row.remindedDays }).where(and(eq(organizationDeletion.id, row.id), isOpen));
  }
}
