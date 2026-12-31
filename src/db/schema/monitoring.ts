import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

/** Problemen met de server waarover de beheerders bericht krijgen. De regel verdwijnt als het is opgelost. */
export const monitorAlert = pgTable("monitor_alert", {
  /** Het onderdeel, bijvoorbeeld `disk`. */
  key: text("key").primaryKey(),
  level: text("level", { enum: ["warning", "problem"] }).notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  /** Leeg zolang de mail nog niet is gelukt. */
  mailedAt: timestamp("mailed_at", { withTimezone: true }),
});
