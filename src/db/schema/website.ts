import { sql } from "drizzle-orm";
import { boolean, check, date, index, integer, jsonb, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

import type { SiteContent, SitePicture } from "@/lib/website/shared";

import { organization } from "./auth";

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
    /** Mogen AI-bedrijven hun modellen trainen op de teksten? Los van vindbaar zijn in AI-zoekmachines. */
    allowsAiTraining: boolean("allows_ai_training").default(true).notNull(),
    /** Codes waarmee Google Search Console en Bing Webmaster Tools zien dat de website van ons is. */
    googleCode: text("google_code").default("").notNull(),
    bingCode: text("bing_code").default("").notNull(),
    newsletterEnabled: boolean("newsletter_enabled").default(false).notNull(),
    /** Zoveel nieuwsbrieven gaan er hoogstens in 24 uur weg. Een gewoon postvak staat maar een paar honderd mails per dag toe. */
    newsletterDailyMax: integer("newsletter_daily_max").default(400).notNull(),
    /** Nummers van diensten die bezoekers meten. Ze laden pas na toestemming. Leeg is uit. */
    analyticsId: text("analytics_id").default("").notNull(),
    adsId: text("ads_id").default("").notNull(),
    metaId: text("meta_id").default("").notNull(),
    /** Het bedrijf waarvan adres, KVK, btw en IBAN op de website staan. Leeg is het bedrijf dat de pakketten verkoopt. */
    companyId: text("company_id").references(() => organization.id, { onDelete: "set null" }),
    /** De naam bij de KVK, als die anders is dan de naam van het bedrijf. */
    legalName: text("legal_name").default("").notNull(),
  },
  (table) => [check("site_settings_one_check", sql`${table.id} = 1`)],
);

/** Rubrieken van de kennisbank en van de veelgestelde vragen. */
export const siteCategory = pgTable(
  "site_category",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: text("kind", { enum: ["article", "question"] }).notNull(),
    locale: text("locale").default("nl").notNull(),
    name: text("name").notNull(),
    description: text("description").default("").notNull(),
    position: integer("position").default(0).notNull(),
    createdAt: createdAt(),
  },
  (table) => [unique("site_category_name_unique").on(table.locale, table.kind, table.name)],
);

/** Pagina's, artikelen en blogberichten van de openbare website. Bezoekers zien alleen `published`. */
export const sitePage = pgTable(
  "site_page",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** `frame` is het menu bovenaan en de onderkant. `article` hoort bij de kennisbank en `post` bij de blog. */
    kind: text("kind", { enum: ["page", "frame", "article", "post"] }).default("page").notNull(),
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
    /** Eigen afbeelding bij delen. Zonder maakt weFactly er zelf een. */
    shareImage: jsonb("share_image").$type<SitePicture>(),
    /** De velden hieronder zijn alleen voor artikelen en blogberichten. */
    categoryId: uuid("category_id").references(() => siteCategory.id, { onDelete: "set null" }),
    position: integer("position").default(0).notNull(),
    summary: text("summary").default("").notNull(),
    cover: jsonb("cover").$type<SitePicture>(),
    authorName: text("author_name").default("").notNull(),
    postedOn: date("posted_on", { mode: "string" }),
    /** De gepubliceerde tekst zonder opmaak, om in te zoeken. */
    searchText: text("search_text").default("").notNull(),
    /** Hoeveel bezoekers zeiden dat het wel of niet hielp. */
    helpedCount: integer("helped_count").default(0).notNull(),
    notHelpedCount: integer("not_helped_count").default(0).notNull(),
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

/** Oude adressen die doorsturen naar waar de pagina nu staat. */
export const siteRedirect = pgTable(
  "site_redirect",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    locale: text("locale").default("nl").notNull(),
    /** Het hele adres zonder schuine streep vooraan, bijvoorbeeld `blog/oude-titel`. */
    path: text("path").notNull(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => sitePage.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (table) => [unique("site_redirect_path_unique").on(table.locale, table.path)],
);

/** Veelgestelde vragen. */
export const siteQuestion = pgTable(
  "site_question",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    locale: text("locale").default("nl").notNull(),
    translationKey: uuid("translation_key").defaultRandom().notNull(),
    categoryId: uuid("category_id").references(() => siteCategory.id, { onDelete: "set null" }),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    /** Pagina of artikel met meer uitleg. */
    moreHref: text("more_href").default("").notNull(),
    position: integer("position").default(0).notNull(),
    isPublished: boolean("is_published").default(true).notNull(),
    helpedCount: integer("helped_count").default(0).notNull(),
    notHelpedCount: integer("not_helped_count").default(0).notNull(),
    createdAt: createdAt(),
  },
  (table) => [unique("site_question_translation_unique").on(table.translationKey, table.locale)],
);

/** Afbeeldingen voor de website. Het id is ook de naam van het bestand. */
export const siteImage = pgTable("site_image", {
  id: uuid("id").primaryKey(),
  name: text("name").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  createdAt: createdAt(),
});
