import { sql } from "drizzle-orm";
import { check, index, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { organization } from "./auth";

/** Welke betaalde modules aanstaan per organisatie. Geen rij betekent: uit. */
export const organizationModule = pgTable(
  "organization_module",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    moduleKey: text("module_key").notNull(),
    enabledAt: timestamp("enabled_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.moduleKey] })],
);

/** Wanneer een bedrijf is gepauzeerd of geblokkeerd, en waarom. Zonder einde geldt het nu. Oude regels blijven staan. */
export const organizationRestriction = pgTable(
  "organization_restriction",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /** Gepauzeerd: alleen bekijken. Geblokkeerd: niemand kan erin en de betaallinks werken niet. Closing: wordt verwijderd, alleen nog downloaden. */
    kind: text("kind", { enum: ["paused", "blocked", "closing"] }).notNull(),
    /** Het bedrijf ziet deze tekst zelf ook. */
    reason: text("reason").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    /** Naam van toen, ook als de gebruiker later is verwijderd. */
    startedByName: text("started_by_name").notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    endedByName: text("ended_by_name").default("").notNull(),
  },
  (table) => [
    index("organization_restriction_org_idx").on(table.organizationId),
    uniqueIndex("organization_restriction_active_key").on(table.organizationId).where(sql`${table.endedAt} is null`),
    check("organization_restriction_reason_check", sql`${table.reason} <> ''`),
  ],
);
