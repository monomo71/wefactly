import { sql } from "drizzle-orm";
import { boolean, check, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { organization, user } from "./auth";

/** Vraag, probleem of idee van een bedrijf aan de beheerder van weFactly. */
export const ticket = pgTable(
  "ticket",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Nummer om over te praten. Loopt door over alle bedrijven heen. */
    number: integer("number").generatedAlwaysAsIdentity().notNull().unique(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["question", "problem", "idea"] }).notNull(),
    /** Een idee heeft eigen statussen, zie lib/tickets.ts. */
    status: text("status", { enum: ["new", "open", "waiting", "solved", "review", "planned", "done", "declined"] }).notNull(),
    subject: text("subject").notNull(),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    /** Naam van toen, ook als de gebruiker later is verwijderd. */
    createdByName: text("created_by_name").notNull(),
    unreadByCustomer: boolean("unread_by_customer").default(false).notNull(),
    unreadByPlatform: boolean("unread_by_platform").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    /** Laatste bericht dat het bedrijf kan zien. */
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("ticket_org_idx").on(table.organizationId, table.lastMessageAt),
    index("ticket_last_idx").on(table.lastMessageAt),
    check("ticket_status_check", sql`(${table.kind} = 'idea') = (${table.status} in ('review', 'planned', 'done', 'declined'))`),
  ],
);

export const ticketMessage = pgTable(
  "ticket_message",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => ticket.id, { onDelete: "cascade" }),
    author: text("author", { enum: ["customer", "platform"] }).notNull(),
    /** Notitie die het bedrijf nooit te zien krijgt. */
    isInternal: boolean("is_internal").default(false).notNull(),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    authorName: text("author_name").notNull(),
    body: text("body").notNull(),
    imageId: uuid("image_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("ticket_message_ticket_idx").on(table.ticketId, table.createdAt),
    index("ticket_message_image_idx").on(table.imageId),
    check("ticket_message_internal_check", sql`not ${table.isInternal} or ${table.author} = 'platform'`),
  ],
);
