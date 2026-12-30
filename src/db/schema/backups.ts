import { sql } from "drizzle-orm";
import { bigint, boolean, check, index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export type BackupContents = { label: string; total: number }[];

/** Instellingen voor back-ups. Er is altijd hoogstens één rij. */
export const backupSettings = pgTable(
  "backup_settings",
  {
    id: integer("id").primaryKey().default(1),
    automatic: boolean("automatic").default(true).notNull(),
    /** Vanaf dit uur, Nederlandse tijd. */
    hour: integer("hour").default(3).notNull(),
    keepDaily: integer("keep_daily").default(7).notNull(),
    keepWeekly: integer("keep_weekly").default(4).notNull(),
    keepMonthly: integer("keep_monthly").default(12).notNull(),
    /** Kopie in opslag die met S3 werkt. */
    remoteEnabled: boolean("remote_enabled").default(false).notNull(),
    remoteEndpoint: text("remote_endpoint").default("").notNull(),
    remoteRegion: text("remote_region").default("").notNull(),
    remoteBucket: text("remote_bucket").default("").notNull(),
    remoteFolder: text("remote_folder").default("wefactly").notNull(),
    remoteKeyId: text("remote_key_id").default("").notNull(),
    /** Versleuteld. Gaat nooit naar de browser. */
    remoteSecret: text("remote_secret").default("").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    check("backup_settings_single_check", sql`${table.id} = 1`),
    check("backup_settings_hour_check", sql`${table.hour} between 0 and 23`),
    check("backup_settings_keep_check", sql`${table.keepDaily} >= 1 and ${table.keepWeekly} >= 0 and ${table.keepMonthly} >= 0`),
  ],
);

/** Lijst van back-ups. De inhoud van deze tabel gaat zelf niet mee in een back-up. */
export const backup = pgTable(
  "backup",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fileName: text("file_name").notNull().unique(),
    kind: text("kind", { enum: ["automatic", "manual", "safety", "imported"] }).notNull(),
    /** "ok" betekent: echt teruggezet in een proefdatabase en gelijk bevonden. "unchecked" is gevonden, maar nog niet gecontroleerd. */
    status: text("status", { enum: ["running", "ok", "failed", "unchecked"] }).notNull(),
    /** Waar hij mee bezig is, of wat er misging. */
    message: text("message").default("").notNull(),
    /** Moment van de gegevens in de back-up. */
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    sizeBytes: bigint("size_bytes", { mode: "number" }).default(0).notNull(),
    /** SHA-256 van het hele bestand. */
    sha256: text("sha256").default("").notNull(),
    appVersion: text("app_version").default("").notNull(),
    contents: jsonb("contents").$type<BackupContents>().default([]).notNull(),
    isLocal: boolean("is_local").default(false).notNull(),
    remote: text("remote", { enum: ["none", "ok", "failed"] }).default("none").notNull(),
    remoteMessage: text("remote_message").default("").notNull(),
    /** Verwijderde bedrijven waarvan zeker is dat ze niet meer in deze back-up staan. */
    cleanedFor: jsonb("cleaned_for").$type<string[]>().default([]).notNull(),
    /** Naam van toen, ook als de gebruiker later is verwijderd. */
    createdByName: text("created_by_name").default("").notNull(),
  },
  (table) => [index("backup_created_idx").on(table.createdAt)],
);
