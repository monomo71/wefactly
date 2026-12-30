import { index, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

import { organization, user } from "./auth";

/** Meldingen voor iedereen in een organisatie. Wie wat heeft gelezen staat in notificationRead. */
export const notification = pgTable(
  "notification",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["invoice_overdue", "quote_expiring", "quote_expired", "reminder_failed", "payment_received", "payment_returned", "member_joined", "plan_failed", "platform_visit", "ticket_reply"] }).notNull(),
    /** Waar de melding over gaat. Samen met `kind` voorkomt dit dubbele meldingen. */
    subjectKey: text("subject_key").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    href: text("href").notNull(),
    /** Wie het deed. Diegene krijgt de melding zelf niet. */
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    /** Alleen voor deze gebruiker. Leeg betekent: voor iedereen in het bedrijf. */
    recipientId: text("recipient_id").references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [unique("notification_subject_key").on(table.organizationId, table.kind, table.subjectKey), index("notification_org_idx").on(table.organizationId, table.createdAt)],
);

export const notificationRead = pgTable(
  "notification_read",
  {
    notificationId: uuid("notification_id")
      .notNull()
      .references(() => notification.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    readAt: timestamp("read_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.notificationId, table.userId] })],
);
