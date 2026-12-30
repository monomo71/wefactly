import { sql } from "drizzle-orm";
import { boolean, check, date, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

/**
 * Bedrijven die worden of zijn verwijderd. Zonder verwijzing naar het bedrijf, want deze regel blijft staan als het weg is.
 * Na het verwijderen blijven alleen de naam, de datums en wie het deed.
 */
export const organizationDeletion = pgTable(
  "organization_deletion",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: text("organization_id").notNull(),
    organizationName: text("organization_name").notNull(),
    /** Het bedrijf leest deze tekst. Wordt leeggemaakt bij het verwijderen. */
    reason: text("reason").notNull(),
    /** Vanaf deze dag kan de beheerder het bedrijf definitief verwijderen. Dat gaat nooit vanzelf. */
    deleteOn: date("delete_on").notNull(),
    /** Bij hoeveel dagen vooraf de laatste herinnering ging. 0 is het bericht aan de beheerders. */
    remindedDays: integer("reminded_days"),
    announcedAt: timestamp("announced_at", { withTimezone: true }).defaultNow().notNull(),
    announcedByName: text("announced_by_name").notNull(),
    canceledAt: timestamp("canceled_at", { withTimezone: true }),
    canceledByName: text("canceled_by_name").default("").notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    deletedByName: text("deleted_by_name").default("").notNull(),
    /** Accounts die mee zijn verwijderd. Nodig om ze ook uit back-ups te halen, ook als die later pas worden geïmporteerd. */
    userIds: jsonb("user_ids").$type<string[]>().default([]).notNull(),
    /** Het bedrijf moet ook uit de back-ups. Geldt ook voor een oude back-up die later wordt teruggezet. */
    cleanBackups: boolean("clean_backups").default(false).notNull(),
    backupsCleanedAt: timestamp("backups_cleaned_at", { withTimezone: true }),
    backupsTriedAt: timestamp("backups_tried_at", { withTimezone: true }),
    backupsMessage: text("backups_message").default("").notNull(),
  },
  (table) => [
    index("organization_deletion_org_idx").on(table.organizationId),
    uniqueIndex("organization_deletion_open_key").on(table.organizationId).where(sql`${table.canceledAt} is null and ${table.deletedAt} is null`),
    check("organization_deletion_end_check", sql`${table.canceledAt} is null or ${table.deletedAt} is null`),
  ],
);
