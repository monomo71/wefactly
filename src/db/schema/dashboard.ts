import { jsonb, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

import { organization, user } from "./auth";

/** Eigen indeling van het dashboard, per gebruiker en per organisatie. Lees hem via app/(app)/dashboard/data.ts, die controleert de inhoud. */
export const dashboardPreference = pgTable(
  "dashboard_preference",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Volgorde, breedte en zichtbaarheid van de tegels. */
    layout: jsonb("layout").$type<unknown>().default([]).notNull(),
    /** Keuzes per tegel, zoals de periode van een grafiek. */
    tiles: jsonb("tiles").$type<Record<string, unknown>>().default({}).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.userId] })],
);
