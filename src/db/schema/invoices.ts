import { sql } from "drizzle-orm";
import { check, date, foreignKey, index, integer, jsonb, numeric, pgTable, text, timestamp, unique, uuid, type AnyPgColumn } from "drizzle-orm/pg-core";

import type { InvoiceParties } from "../../lib/invoice";
import { organization } from "./auth";
import { customer } from "./customers";
import { product } from "./products";
import { quote } from "./quotes";

const organizationId = () =>
  text("organization_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" });

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
};

/** Een concept is vrij te wijzigen. Een definitieve factuur heeft een nummer en verandert niet meer, op de betaling na. */
export const invoice = pgTable(
  "invoice",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: organizationId(),
    status: text("status", { enum: ["draft", "final"] }).default("draft").notNull(),
    /** Pas bij definitief maken uitgegeven, zodat er geen gaten in de nummering komen. */
    number: text("number"),
    customerId: uuid("customer_id").notNull(),
    /** Gevuld bij een creditfactuur: de factuur die wordt gecrediteerd. */
    creditsInvoiceId: uuid("credits_invoice_id"),
    /** De offerte waaruit deze factuur is gemaakt. */
    quoteId: uuid("quote_id"),
    invoiceDate: date("invoice_date").notNull(),
    deliveryDate: date("delivery_date"),
    paymentTermDays: integer("payment_term_days").notNull(),
    dueDate: date("due_date").notNull(),
    reference: text("reference").default("").notNull(),
    notes: text("notes").default("").notNull(),
    totalExcl: numeric("total_excl", { precision: 14, scale: 2 }).notNull(),
    totalVat: numeric("total_vat", { precision: 14, scale: 2 }).notNull(),
    totalIncl: numeric("total_incl", { precision: 14, scale: 2 }).notNull(),
    /** Gegevens van bedrijf en klant op het moment van definitief maken. */
    parties: jsonb("parties").$type<InvoiceParties>(),
    settledOn: date("settled_on"),
    /** Betaald, of weggestreept tegen een creditfactuur. */
    settledBy: text("settled_by", { enum: ["payment", "credit"] }),
    ...timestamps,
  },
  (table) => [
    unique("invoice_org_id_key").on(table.organizationId, table.id),
    unique("invoice_org_number_key").on(table.organizationId, table.number),
    index("invoice_customer_idx").on(table.customerId),
    index("invoice_credits_idx").on(table.creditsInvoiceId),
    index("invoice_quote_idx").on(table.quoteId),
    foreignKey({
      name: "invoice_quote_fk",
      columns: [table.organizationId, table.quoteId],
      foreignColumns: [quote.organizationId, quote.id],
    }),
    foreignKey({
      name: "invoice_customer_fk",
      columns: [table.organizationId, table.customerId],
      foreignColumns: [customer.organizationId, customer.id],
    }),
    foreignKey({
      name: "invoice_credits_fk",
      columns: [table.organizationId, table.creditsInvoiceId],
      foreignColumns: [table.organizationId as AnyPgColumn, table.id as AnyPgColumn],
    }),
    check(
      "invoice_final_check",
      sql`(${table.status} = 'draft' and ${table.number} is null and ${table.settledOn} is null) or (${table.status} = 'final' and ${table.number} is not null and ${table.parties} is not null)`,
    ),
    check("invoice_settled_check", sql`(${table.settledOn} is null) = (${table.settledBy} is null)`),
  ],
);

export const invoiceLine = pgTable(
  "invoice_line",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: organizationId(),
    invoiceId: uuid("invoice_id").notNull(),
    position: integer("position").notNull(),
    /** Alleen een verwijzing. Tekst en prijs op de regel staan los van het product. */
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
    index("invoice_line_invoice_idx").on(table.invoiceId),
    index("invoice_line_product_idx").on(table.productId),
    foreignKey({
      name: "invoice_line_invoice_fk",
      columns: [table.organizationId, table.invoiceId],
      foreignColumns: [invoice.organizationId, invoice.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "invoice_line_product_fk",
      columns: [table.organizationId, table.productId],
      foreignColumns: [product.organizationId, product.id],
    }),
  ],
);
