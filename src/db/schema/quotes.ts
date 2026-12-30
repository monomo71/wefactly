import { sql } from "drizzle-orm";
import { check, date, foreignKey, index, integer, jsonb, numeric, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

import type { InvoiceParties } from "../../lib/invoice";
import { organization } from "./auth";
import { customer } from "./customers";
import { product } from "./products";

const organizationId = () =>
  text("organization_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" });

/** Een offerte is te wijzigen zolang het een concept is. Verlopen en gefactureerd worden berekend, niet opgeslagen. */
export const quote = pgTable(
  "quote",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: organizationId(),
    status: text("status", { enum: ["draft", "sent", "accepted", "declined"] }).default("draft").notNull(),
    number: text("number").notNull(),
    customerId: uuid("customer_id").notNull(),
    quoteDate: date("quote_date").notNull(),
    validUntil: date("valid_until").notNull(),
    /** De einddatum waarvoor al een herinnering is verstuurd. Een verlengde offerte krijgt er dus opnieuw een. */
    remindedFor: date("reminded_for"),
    reference: text("reference").default("").notNull(),
    notes: text("notes").default("").notNull(),
    totalExcl: numeric("total_excl", { precision: 14, scale: 2 }).notNull(),
    totalVat: numeric("total_vat", { precision: 14, scale: 2 }).notNull(),
    totalIncl: numeric("total_incl", { precision: 14, scale: 2 }).notNull(),
    /** Gegevens van bedrijf en klant op het moment van versturen. */
    parties: jsonb("parties").$type<InvoiceParties>(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    unique("quote_org_id_key").on(table.organizationId, table.id),
    unique("quote_org_number_key").on(table.organizationId, table.number),
    index("quote_customer_idx").on(table.customerId),
    foreignKey({
      name: "quote_customer_fk",
      columns: [table.organizationId, table.customerId],
      foreignColumns: [customer.organizationId, customer.id],
    }),
    check("quote_parties_check", sql`(${table.status} = 'draft') = (${table.parties} is null)`),
  ],
);

export const quoteLine = pgTable(
  "quote_line",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: organizationId(),
    quoteId: uuid("quote_id").notNull(),
    position: integer("position").notNull(),
    productId: uuid("product_id"),
    description: text("description").notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull(),
    unit: text("unit").default("").notNull(),
    priceExcl: numeric("price_excl", { precision: 12, scale: 4 }).notNull(),
    priceIncl: numeric("price_incl", { precision: 12, scale: 2 }).notNull(),
    priceBasis: text("price_basis", { enum: ["excl", "incl"] }).notNull(),
    vatRate: integer("vat_rate").notNull(),
  },
  (table) => [
    index("quote_line_quote_idx").on(table.quoteId),
    index("quote_line_product_idx").on(table.productId),
    foreignKey({
      name: "quote_line_quote_fk",
      columns: [table.organizationId, table.quoteId],
      foreignColumns: [quote.organizationId, quote.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "quote_line_product_fk",
      columns: [table.organizationId, table.productId],
      foreignColumns: [product.organizationId, product.id],
    }),
  ],
);
