import { sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

import type { SiteContent } from "@/lib/website/shared";

const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();

/** Er is altijd hoogstens één rij. */
export const siteSettings = pgTable(
  "site_settings",
  {
    id: integer("id").primaryKey().default(1),
    /** Of de openbare website aan staat. */
    isEnabled: boolean("is_enabled").default(false).notNull(),
    /** Tot welk nummer de startpagina's van weFactly al zijn klaargezet. */
    starterVersion: integer("starter_version").default(0).notNull(),
  },
  (table) => [check("site_settings_one_check", sql`${table.id} = 1`)],
);

/** Pagina's van de openbare website. Bezoekers zien alleen `published`. */
export const sitePage = pgTable(
  "site_page",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** `frame` is het menu bovenaan en de onderkant, die op elke pagina staan. */
    kind: text("kind", { enum: ["page", "frame"] }).default("page").notNull(),
    locale: text("locale").default("nl").notNull(),
    /** Dezelfde pagina in een andere taal heeft dezelfde sleutel. */
    translationKey: uuid("translation_key").defaultRandom().notNull(),
    /** Het adres zonder schuine streep. Leeg is de homepage. */
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    /** Titel en omschrijving in Google en bij delen. */
    seoTitle: text("seo_title").default("").notNull(),
    seoDescription: text("seo_description").default("").notNull(),
    isHidden: boolean("is_hidden").default(false).notNull(),
    draft: jsonb("draft").$type<SiteContent>().notNull(),
    published: jsonb("published").$type<SiteContent>(),
    /** Gaat bij elke keer opslaan omhoog. Zo overschrijft een tweede venster geen nieuwer werk. */
    revision: integer("revision").default(1).notNull(),
    draftSavedAt: timestamp("draft_saved_at", { withTimezone: true }).defaultNow().notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (table) => [unique("site_page_slug_unique").on(table.locale, table.kind, table.slug), unique("site_page_translation_unique").on(table.translationKey, table.locale)],
);

/** Eerder gepubliceerde versies van een pagina. */
export const sitePageVersion = pgTable(
  "site_page_version",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => sitePage.id, { onDelete: "cascade" }),
    content: jsonb("content").$type<SiteContent>().notNull(),
    publishedByName: text("published_by_name").notNull(),
    createdAt: createdAt(),
  },
  (table) => [index("site_page_version_page_idx").on(table.pageId, table.createdAt)],
);

/** Afbeeldingen voor de website. Het id is ook de naam van het bestand. */
export const siteImage = pgTable("site_image", {
  id: uuid("id").primaryKey(),
  name: text("name").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  createdAt: createdAt(),
});
