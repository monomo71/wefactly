import { boolean, integer, numeric, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { organization } from "./auth";

const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();

/** Bedrijfsgegevens en standaardwaarden. Lees ze via getSettings, die vult ontbrekende waarden aan. */
export const organizationSettings = pgTable("organization_settings", {
  organizationId: text("organization_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  companyName: text("company_name").default("").notNull(),
  email: text("email").default("").notNull(),
  phone: text("phone").default("").notNull(),
  mobile: text("mobile").default("").notNull(),
  website: text("website").default("").notNull(),
  street: text("street").default("").notNull(),
  zipCode: text("zip_code").default("").notNull(),
  city: text("city").default("").notNull(),
  country: text("country").default("NL").notNull(),
  cocNumber: text("coc_number").default("").notNull(),
  vatNumber: text("vat_number").default("").notNull(),
  iban: text("iban").default("").notNull(),
  accountHolder: text("account_holder").default("").notNull(),
  logoId: uuid("logo_id"),
  defaultVatRate: numeric("default_vat_rate", { precision: 5, scale: 2, mode: "number" }).default(21).notNull(),
  paymentTermDays: integer("payment_term_days").default(14).notNull(),
  quoteValidDays: integer("quote_valid_days").default(30).notNull(),
  updatedAt: updatedAt(),
});

/** Nummerreeks per onderdeel. Nummers uitgeven gaat via takeNextNumber. */
export const numberSequence = pgTable(
  "number_sequence",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["customer", "product", "quote", "invoice"] }).notNull(),
    prefix: text("prefix").notNull(),
    includeYear: boolean("include_year").notNull(),
    digits: integer("digits").notNull(),
    nextNumber: integer("next_number").notNull(),
    /** Jaar waarin nextNumber geldt. Met jaartal begint de reeks elk jaar opnieuw bij 1. */
    year: integer("year").notNull(),
    updatedAt: updatedAt(),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.kind] })],
);
