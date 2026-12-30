import { sql } from "drizzle-orm";
import { boolean, check, date, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import { organization } from "./auth";

/**
 * De pakketten van weFactly. De vaste pakketten staan er vanaf het begin in en zijn niet te verwijderen.
 * Alle bedragen zijn in centen, per jaar en exclusief btw.
 */
export const plan = pgTable(
  "plan",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    /** Free en basic hebben geen modules. Bij bundle kiest een bedrijf ze zelf, met korting. All heeft alles. Custom stelt de beheerder zelf samen. */
    kind: text("kind", { enum: ["free", "basic", "bundle", "all", "custom"] }).notNull(),
    name: text("name").notNull(),
    description: text("description").default("").notNull(),
    yearPrice: integer("year_price").default(0).notNull(),
    /** Aantal facturen per maand. Leeg betekent onbeperkt. */
    invoiceLimit: integer("invoice_limit"),
    /** Alleen voor een bundel: vanaf dit aantal gekozen modules, en hoeveel daarvan gratis zijn. */
    minModules: integer("min_modules").default(0).notNull(),
    freeModules: integer("free_modules").default(0).notNull(),
    /** Alleen voor een eigen pakket: welke modules erin zitten. */
    modules: jsonb("modules").$type<string[]>().default([]).notNull(),
    /** Klanten kunnen dit pakket zien en kiezen. Een eigen pakket is nooit openbaar. */
    isPublic: boolean("is_public").default(false).notNull(),
    position: integer("position").default(100).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    check("plan_price_check", sql`${table.yearPrice} >= 0`),
    check("plan_limit_check", sql`${table.invoiceLimit} is null or ${table.invoiceLimit} >= 1`),
    check("plan_bundle_check", sql`${table.kind} <> 'bundle' or (${table.freeModules} >= 1 and ${table.minModules} > ${table.freeModules})`),
    check("plan_custom_check", sql`${table.kind} <> 'custom' or not ${table.isPublic}`),
  ],
);

/** Prijs van een losse module. Geen rij betekent: nog geen prijs en niet te koop. */
export const modulePrice = pgTable(
  "module_price",
  {
    moduleKey: text("module_key").primaryKey(),
    yearPrice: integer("year_price").default(0).notNull(),
    isForSale: boolean("is_for_sale").default(false).notNull(),
  },
  (table) => [check("module_price_check", sql`${table.yearPrice} >= 0`)],
);

/** Of pakketten gelden, en wat het extra kost om per kwartaal of per maand te betalen. Er is altijd hoogstens één rij. */
export const planSettings = pgTable(
  "plan_settings",
  {
    id: integer("id").primaryKey().default(1),
    /** Uit betekent: geen limiet en geen pakketten in beeld. Zo heeft wie weFactly zelf installeert er geen last van. */
    isEnabled: boolean("is_enabled").default(false).notNull(),
    quarterPercent: integer("quarter_percent").default(5).notNull(),
    /** Kosten van de betaalprovider per betaling, in centen. */
    quarterCosts: integer("quarter_costs").default(35).notNull(),
    monthPercent: integer("month_percent").default(10).notNull(),
    monthCosts: integer("month_costs").default(35).notNull(),
    /** Zoveel dagen houdt een bedrijf het pakket nadat een betaling is mislukt. 0 is meteen terug naar gratis. */
    graceDays: integer("grace_days").default(14).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    check("plan_settings_single_check", sql`${table.id} = 1`),
    check("plan_settings_amounts_check", sql`${table.quarterPercent} >= 0 and ${table.quarterCosts} >= 0 and ${table.monthPercent} >= 0 and ${table.monthCosts} >= 0`),
    check("plan_settings_grace_check", sql`${table.graceDays} between 0 and 60`),
  ],
);

/** Een pakket dat een bedrijf gratis heeft gekregen. */
export const planGift = pgTable("plan_gift", {
  organizationId: text("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  planId: text("plan_id")
    .notNull()
    .references(() => plan.id, { onDelete: "restrict" }),
  /** Tot en met deze dag. Leeg betekent zonder einde. */
  until: date("until"),
  /** Alleen voor de beheerder. */
  note: text("note").default("").notNull(),
  givenAt: timestamp("given_at", { withTimezone: true }).defaultNow().notNull(),
  /** Naam van toen, ook als de gebruiker later is verwijderd. */
  givenByName: text("given_by_name").notNull(),
});
