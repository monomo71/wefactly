import { sql } from "drizzle-orm";
import { boolean, check, date, foreignKey, index, integer, jsonb, numeric, pgTable, text, timestamp, unique, uniqueIndex, uuid, type AnyPgColumn } from "drizzle-orm/pg-core";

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
    /** De dag van definitief maken. Telt voor de limiet van het pakket. Leeg bij facturen van voor de pakketten. */
    finalizedOn: date("finalized_on"),
    customerId: uuid("customer_id").notNull(),
    /** Gevuld bij een creditfactuur: de factuur die wordt gecrediteerd. */
    creditsInvoiceId: uuid("credits_invoice_id"),
    /** De offerte waaruit deze factuur is gemaakt. */
    quoteId: uuid("quote_id"),
    invoiceDate: date("invoice_date").notNull(),
    deliveryDate: date("delivery_date"),
    paymentTermDays: integer("payment_term_days").notNull(),
    dueDate: date("due_date").notNull(),
    /** Deel dat vooraf betaald moet worden. Alle vier gevuld, of alle vier leeg. */
    depositPercent: integer("deposit_percent"),
    depositTermDays: integer("deposit_term_days"),
    depositDueDate: date("deposit_due_date"),
    depositAmount: numeric("deposit_amount", { precision: 14, scale: 2 }),
    reference: text("reference").default("").notNull(),
    notes: text("notes").default("").notNull(),
    totalExcl: numeric("total_excl", { precision: 14, scale: 2 }).notNull(),
    totalVat: numeric("total_vat", { precision: 14, scale: 2 }).notNull(),
    totalIncl: numeric("total_incl", { precision: 14, scale: 2 }).notNull(),
    /** Gegevens van bedrijf en klant op het moment van definitief maken. */
    parties: jsonb("parties").$type<InvoiceParties>(),
    /** Som van de regels in invoicePayment. Alleen lib/payments.ts werkt dit bij, samen met settledOn en settledBy. */
    paidTotal: numeric("paid_total", { precision: 14, scale: 2 }).default("0").notNull(),
    /** Geheim deel van de betaallink. Wordt gemaakt zodra de link voor het eerst nodig is. */
    payToken: text("pay_token").unique("invoice_pay_token_key"),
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
    check("invoice_deposit_check", sql`num_nonnulls(${table.depositPercent}, ${table.depositTermDays}, ${table.depositDueDate}, ${table.depositAmount}) in (0, 4)`),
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

/** Elke ontvangen betaling. Bij een creditfactuur is het bedrag negatief: dan is er geld teruggegeven. */
export const invoicePayment = pgTable(
  "invoice_payment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: organizationId(),
    invoiceId: uuid("invoice_id").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    /** Deel dat bovenop de factuur is betaald voor aanmaningskosten. */
    costs: numeric("costs", { precision: 14, scale: 2 }).default("0").notNull(),
    paidOn: date("paid_on").notNull(),
    /** "credit" is een verrekening tussen een factuur en een creditfactuur. Die regels maakt lib/payments.ts zelf. */
    method: text("method", { enum: ["bank", "card", "cash", "other", "online", "credit"] }).notNull(),
    createdByName: text("created_by_name").default("").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("invoice_payment_invoice_idx").on(table.invoiceId),
    foreignKey({
      name: "invoice_payment_invoice_fk",
      columns: [table.organizationId, table.invoiceId],
      foreignColumns: [invoice.organizationId, invoice.id],
    }).onDelete("cascade"),
  ],
);

/** Elke herinnering, aanmaning en overdracht aan incasso. */
export const invoiceReminder = pgTable(
  "invoice_reminder",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: organizationId(),
    invoiceId: uuid("invoice_id").notNull(),
    /** Waarvoor: de aanbetaling of de hele factuur. */
    term: text("term", { enum: ["deposit", "full"] }).notNull(),
    step: text("step", { enum: ["reminder1", "reminder2", "notice1", "notice2", "collection"] }).notNull(),
    /** "sending" houdt een tweede verzending tegen zolang de mail onderweg is. */
    state: text("state", { enum: ["sending", "done"] }).default("sending").notNull(),
    /** "other" is bijvoorbeeld een brief per post. */
    channel: text("channel", { enum: ["mail", "other"] }).notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    costs: numeric("costs", { precision: 14, scale: 2 }).default("0").notNull(),
    isAutomatic: boolean("is_automatic").default(false).notNull(),
    sentOn: date("sent_on").notNull(),
    createdByName: text("created_by_name").default("").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("invoice_reminder_invoice_idx").on(table.invoiceId),
    uniqueIndex("invoice_reminder_sending_key").on(table.invoiceId).where(sql`${table.state} = 'sending'`),
    foreignKey({
      name: "invoice_reminder_invoice_fk",
      columns: [table.organizationId, table.invoiceId],
      foreignColumns: [invoice.organizationId, invoice.id],
    }).onDelete("cascade"),
  ],
);
