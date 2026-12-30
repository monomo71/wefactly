import { date, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import { organization } from "./auth";

/** Bedrijven die lang niet zijn gebruikt en daar bericht van kregen. De regel verdwijnt zodra er weer iemand inlogt. */
export const organizationInactivity = pgTable("organization_inactivity", {
  organizationId: text("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  /** Laatste wijziging van deze regel. Is er daarna iemand bezig geweest, dan is de regel voorbij. */
  markedAt: timestamp("marked_at", { withTimezone: true }).defaultNow().notNull(),
  /** Wanneer de eigenaars de mail kregen. Leeg als die nog niet weg is, of als de beheerder het bedrijf bewaart. */
  noticedAt: timestamp("noticed_at", { withTimezone: true }),
  /** Tot en met deze dag kan het bedrijf reageren. */
  respondBy: date("respond_by"),
  adminNotifiedAt: timestamp("admin_notified_at", { withTimezone: true }),
  /** De beheerder heeft gekozen om het bedrijf te bewaren. Tot die dag komt er geen nieuwe mail. */
  keptUntil: date("kept_until"),
  /** Hoogstens één poging per dag. */
  triedOn: date("tried_on"),
});
