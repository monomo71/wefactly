import { index, integer, jsonb, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

import type { SiteContent } from "@/lib/website/shared";

const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();

/** Wie de nieuwsbrief van weFactly wil. Alleen `active` krijgt mail. */
export const newsletterSubscriber = pgTable("newsletter_subscriber", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Altijd in kleine letters. */
  email: text("email").notNull().unique(),
  locale: text("locale").default("nl").notNull(),
  /** Geheim deel van de links om te bevestigen en af te melden. Blijft hetzelfde, zodat ook een oude nieuwsbrief een werkende link houdt. */
  token: text("token").notNull().unique(),
  status: text("status", { enum: ["pending", "active", "unsubscribed"] }).default("pending").notNull(),
  /** Gevuld zolang een aanmelding nog niet is bevestigd. */
  requestedAt: timestamp("requested_at", { withTimezone: true }),
  changedAt: timestamp("changed_at", { withTimezone: true }).defaultNow().notNull(),
  createdAt: createdAt(),
});

/** Bewijs van toestemming: wat iemand deed, wanneer, waar en welke tekst daarbij stond. */
export const newsletterEvent = pgTable(
  "newsletter_event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    subscriberId: uuid("subscriber_id")
      .notNull()
      .references(() => newsletterSubscriber.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["requested", "confirmed", "unsubscribed"] }).notNull(),
    /** Bijvoorbeeld "Website, /blog" of "Instellingen". */
    source: text("source").notNull(),
    consentText: text("consent_text").default("").notNull(),
    createdAt: createdAt(),
  },
  (table) => [index("newsletter_event_subscriber_idx").on(table.subscriberId, table.createdAt)],
);

/** Een nieuwsbrief uit de editor. Onderwerp en voorproefje staan in `content.root.props`. */
export const newsletter = pgTable("newsletter", {
  id: uuid("id").primaryKey().defaultRandom(),
  locale: text("locale").default("nl").notNull(),
  content: jsonb("content").$type<SiteContent>().notNull(),
  /** Gaat bij elke keer opslaan omhoog. Zo overschrijft een tweede venster geen nieuwer werk. */
  revision: integer("revision").default(1).notNull(),
  savedAt: timestamp("saved_at", { withTimezone: true }).defaultNow().notNull(),
  createdAt: createdAt(),
});

/** De opgemaakte mail zoals hij wordt verstuurd. Op de plek van de afmeldlink staat nog geen persoon. */
export type RenderedNewsletter = { subject: string; html: string; text: string; images: string[] };

/** Een nieuwsbrief die naar een groep gaat. De inhoud ligt vast, dus later aanpassen verandert niets aan wat is verstuurd. */
export const newsletterMailing = pgTable("newsletter_mailing", {
  id: uuid("id").primaryKey().defaultRandom(),
  newsletterId: uuid("newsletter_id").references(() => newsletter.id, { onDelete: "set null" }),
  subject: text("subject").notNull(),
  rendered: jsonb("rendered").$type<RenderedNewsletter>().notNull(),
  audience: text("audience", { enum: ["all", "customers", "others"] }).notNull(),
  status: text("status", { enum: ["scheduled", "sending", "paused", "done", "stopped"] }).default("scheduled").notNull(),
  sendAt: timestamp("send_at", { withTimezone: true }).notNull(),
  /** Na een storing van de mailserver wacht de verzending tot dit moment. */
  retryAt: timestamp("retry_at", { withTimezone: true }),
  /** Storingen op rij. Bij te veel gaat de verzending op pauze. */
  problems: integer("problems").default(0).notNull(),
  /** Waarom hij wacht of op pauze staat. */
  note: text("note").default("").notNull(),
  createdByName: text("created_by_name").default("").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdAt: createdAt(),
});

/** Eén regel per ontvanger. Zo krijgt niemand dezelfde mailing twee keer. */
export const newsletterDelivery = pgTable(
  "newsletter_delivery",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    mailingId: uuid("mailing_id")
      .notNull()
      .references(() => newsletterMailing.id, { onDelete: "cascade" }),
    subscriberId: uuid("subscriber_id")
      .notNull()
      .references(() => newsletterSubscriber.id, { onDelete: "cascade" }),
    /** `sending` staat er al voordat de mail weggaat. Valt de server dan uit, dan sturen we hem niet nog eens. */
    status: text("status", { enum: ["queued", "sending", "sent", "failed", "skipped"] }).default("queued").notNull(),
    note: text("note").default("").notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [unique("newsletter_delivery_once_key").on(table.mailingId, table.subscriberId), index("newsletter_delivery_status_idx").on(table.status, table.changedAt)],
);

/** Bewijs van een cookiekeuze. Het id staat ook in de cookie van de bezoeker; verder weten we niet wie het is. */
export const cookieChoice = pgTable("cookie_choice", {
  id: uuid("id").primaryKey(),
  /** Per dienst of het mag, bijvoorbeeld `{ "analytics": true }`. */
  choices: jsonb("choices").$type<Record<string, boolean>>().notNull(),
  createdAt: createdAt(),
});
