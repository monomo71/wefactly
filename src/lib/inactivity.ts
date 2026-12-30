import "server-only";

import { and, eq, inArray, isNull, lt, sql } from "drizzle-orm";

import { db } from "@/db";
import { organization, organizationInactivity } from "@/db/schema";
import { addDays, addMonths, currentHour, formatDate, MAIL_HOUR, today } from "@/lib/dates";
import { getPlatformSettings } from "@/lib/mail/account";
import { sendInactiveListMail, sendInactiveMail } from "@/lib/mail/platform";
import { isRunning } from "@/lib/plans";
import { getOwners } from "@/lib/restrictions";

/**
 * Bedrijven waar al lang niemand heeft ingelogd. De eigenaars krijgen een mail; logt er niemand in, dan hoort de beheerder dat.
 * Er wordt hier nooit iets verwijderd. Dat kondigt de beheerder zelf aan.
 */

const MAX_PER_ROUND = 50;

/** Laatste keer dat iemand van het bedrijf inlogde, ook als dat voor een ander bedrijf was. */
const activeAt = sql`greatest(${organization.createdAt}, (
  select max(greatest(own.created_at, coalesce(other.last_active_at, own.created_at)))
  from member own join member other on other.user_id = own.user_id
  where own.organization_id = ${organization.id}
))`;
const dayOf = (moment: unknown) => sql<string>`to_char(${moment} at time zone 'Europe/Amsterdam', 'YYYY-MM-DD')`;

/** Het eigen bedrijf van een beheerder en het bedrijf dat de pakketten verkoopt blijven erbuiten, net als wat al stilstaat. */
const isCandidate = sql`not exists (select 1 from member m join "user" u on u.id = m.user_id where m.organization_id = ${organization.id} and u.role = 'admin')
  and not exists (select 1 from billing_settings b where b.seller_id = ${organization.id})
  and not exists (select 1 from organization_restriction r where r.organization_id = ${organization.id} and r.ended_at is null)`;

async function notifyOwners(months: number, days: number) {
  const day = today();
  const rows = await db
    .select({ id: organization.id, name: organization.name, activeOn: dayOf(activeAt) })
    .from(organization)
    .leftJoin(organizationInactivity, eq(organizationInactivity.organizationId, organization.id))
    .where(
      and(
        isCandidate,
        sql`${dayOf(activeAt)} <= ${addMonths(day, -months)}`,
        isNull(organizationInactivity.noticedAt),
        sql`coalesce(${organizationInactivity.keptUntil} < ${day}::date, true)`,
        sql`coalesce(${organizationInactivity.triedOn} < ${day}::date, true)`,
      ),
    )
    .limit(MAX_PER_ROUND);
  for (const row of rows) {
    try {
      // Wie betaalt, wil het bedrijf duidelijk houden.
      if (await isRunning(db, row.id)) continue;
      const respondBy = addDays(day, days);
      const values = { markedAt: new Date(), noticedAt: new Date(), respondBy, adminNotifiedAt: null, keptUntil: null, triedOn: day };
      // Eerst vastleggen, zodat niemand het bericht twee keer krijgt.
      const claimed = await db
        .insert(organizationInactivity)
        .values({ organizationId: row.id, ...values })
        .onConflictDoUpdate({ target: organizationInactivity.organizationId, set: values, setWhere: isNull(organizationInactivity.noticedAt) })
        .returning({ id: organizationInactivity.organizationId });
      if (claimed.length === 0) continue;
      let isSent = false;
      for (const owner of await getOwners(row.id)) isSent = (await sendInactiveMail(owner, { organisatie: row.name, "laatst actief": formatDate(row.activeOn, "long"), "reageren tot": formatDate(respondBy, "long") })) || isSent;
      // Niet gelukt: morgen opnieuw.
      if (!isSent) await db.update(organizationInactivity).set({ noticedAt: null, respondBy: null }).where(eq(organizationInactivity.organizationId, row.id));
    } catch (error) {
      // Een probleem bij één bedrijf mag de andere niet ophouden.
      console.error("Bericht over een ongebruikt bedrijf mislukt", row.id, error);
    }
  }
}

async function notifyAdmins() {
  const rows = await db
    .select({ id: organization.id, name: organization.name, activeOn: dayOf(activeAt) })
    .from(organizationInactivity)
    .innerJoin(organization, eq(organization.id, organizationInactivity.organizationId))
    .where(and(isCandidate, lt(organizationInactivity.respondBy, today()), isNull(organizationInactivity.adminNotifiedAt)));
  if (rows.length === 0) return;
  const ids = rows.map((row) => row.id);
  const claimed = await db
    .update(organizationInactivity)
    .set({ adminNotifiedAt: new Date() })
    .where(and(inArray(organizationInactivity.organizationId, ids), isNull(organizationInactivity.adminNotifiedAt)))
    .returning({ id: organizationInactivity.organizationId });
  const mine = rows.filter((row) => claimed.some((item) => item.id === row.id));
  if (mine.length === 0) return;
  const isSent = await sendInactiveListMail(mine.map((row) => `${row.name}, laatst actief op ${formatDate(row.activeOn, "long")}`).join("\n"));
  if (!isSent) await db.update(organizationInactivity).set({ adminNotifiedAt: null }).where(inArray(organizationInactivity.organizationId, mine.map((row) => row.id)));
}

/** Draait mee met de automatische taken. */
export async function checkInactivity() {
  // Wie weer heeft ingelogd, heeft gereageerd.
  await db.delete(organizationInactivity).where(sql`exists (
    select 1 from member own join member other on other.user_id = own.user_id
    where own.organization_id = ${organizationInactivity.organizationId} and other.last_active_at > ${organizationInactivity.markedAt}
  )`);
  const { inactiveMonths, inactiveResponseDays } = await getPlatformSettings();
  if (inactiveMonths === 0 || currentHour() < MAIL_HOUR) return;
  await notifyOwners(inactiveMonths, inactiveResponseDays);
  await notifyAdmins();
}

/** Bedrijven die de mail hebben gekregen en nog niet hebben gereageerd. */
export async function listInactive() {
  const rows = await db.select().from(organizationInactivity);
  return rows.flatMap((row) =>
    row.noticedAt && row.respondBy
      ? [{ organizationId: row.organizationId, noticedLabel: formatDate(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(row.noticedAt), "long"), respondByLabel: formatDate(row.respondBy, "long"), isOverdue: row.respondBy < today() }]
      : [],
  );
}

/** De beheerder bewaart het bedrijf. De telling begint dan opnieuw. */
export async function keepInactive(organizationId: string) {
  const { inactiveMonths } = await getPlatformSettings();
  const rows = await db
    .update(organizationInactivity)
    .set({ markedAt: new Date(), noticedAt: null, respondBy: null, adminNotifiedAt: null, keptUntil: addMonths(today(), Math.max(1, inactiveMonths)) })
    .where(eq(organizationInactivity.organizationId, organizationId))
    .returning({ id: organizationInactivity.organizationId });
  return rows.length > 0;
}
