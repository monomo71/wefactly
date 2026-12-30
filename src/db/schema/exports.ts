import { sql } from "drizzle-orm";
import { bigint, boolean, check, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { organization, user } from "./auth";

/** Elke keer dat iemand de administratie van een bedrijf downloadt. Het bestand zelf wordt nergens bewaard. */
export const administrationExport = pgTable(
  "administration_export",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /** Leeg betekent: alles. */
    year: integer("year"),
    status: text("status", { enum: ["running", "done", "failed"] }).default("running").notNull(),
    /** Gedownload door de beheerder van weFactly. Dan is een reden verplicht, die het bedrijf ook leest. */
    byPlatform: boolean("by_platform").default(false).notNull(),
    reason: text("reason").default("").notNull(),
    documents: integer("documents").default(0).notNull(),
    documentsDone: integer("documents_done").default(0).notNull(),
    /** Aantal pdf's dat niet gemaakt kon worden. Ze staan in Leesmij.txt. */
    documentsFailed: integer("documents_failed").default(0).notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).default(0).notNull(),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    /** Naam van toen, ook als de gebruiker later is verwijderd. */
    createdByName: text("created_by_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    /** Vanaf dit moment is de download begonnen. Kan maar één keer. */
    startedAt: timestamp("started_at", { withTimezone: true }),
    /** Laatste teken van leven. Zo is te zien of een download is afgebroken. */
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("administration_export_org_idx").on(table.organizationId, table.createdAt),
    check("administration_export_reason_check", sql`not ${table.byPlatform} or ${table.reason} <> ''`),
  ],
);
