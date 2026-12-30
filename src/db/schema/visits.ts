import { sql } from "drizzle-orm";
import { boolean, check, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { organization, user } from "./auth";

/** Keren dat een beheerder van weFactly bij een bedrijf heeft ingelogd. Het bedrijf kan dit zelf terugzien, dus regels blijven staan. */
export const platformVisit = pgTable(
  "platform_visit",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /** Geldt alleen in deze sessie. Zonder verwijzing in de database, want sessies zitten niet in back-ups. */
    sessionId: text("session_id").notNull(),
    adminId: text("admin_id").references(() => user.id, { onDelete: "set null" }),
    /** Naam van toen, ook als de gebruiker later is verwijderd. */
    adminName: text("admin_name").notNull(),
    /** Het bedrijf leest deze tekst. */
    reason: text("reason").notNull(),
    /** Zonder dit kan de beheerder alleen bekijken. */
    canEdit: boolean("can_edit").default(false).notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
  },
  (table) => [
    index("platform_visit_org_idx").on(table.organizationId, table.startedAt),
    index("platform_visit_session_idx").on(table.sessionId),
    check("platform_visit_reason_check", sql`${table.reason} <> ''`),
  ],
);
