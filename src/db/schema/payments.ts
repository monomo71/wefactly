import { boolean, foreignKey, index, numeric, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

import { organization } from "./auth";
import { invoice } from "./invoices";

const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();

/** De eigen betaaldienst van een bedrijf, waarmee klanten facturen online betalen. */
export const paymentAccount = pgTable(
  "payment_account",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    provider: text("provider", { enum: ["mollie"] }).notNull(),
    /** Versleutelde API-sleutel. Gaat nooit naar de browser. */
    secret: text("secret").notNull(),
    isTest: boolean("is_test").notNull(),
    /** Stuurt de klant na een online betaling automatisch een bedankmail. */
    thankCustomer: boolean("thank_customer").default(false).notNull(),
    updatedAt: updatedAt(),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.provider] })],
);

/** Elke poging om online te betalen. Pas als de betaaldienst zegt dat er betaald is, komt er een regel in invoicePayment. */
export const onlinePayment = pgTable(
  "online_payment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    invoiceId: uuid("invoice_id").notNull(),
    provider: text("provider", { enum: ["mollie"] }).notNull(),
    /** Nummer bij de betaaldienst. */
    providerId: text("provider_id").notNull(),
    isTest: boolean("is_test").notNull(),
    status: text("status", { enum: ["open", "paid", "failed"] }).default("open").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    /** Wat er op de factuur en op de kosten is geboekt. Samen minder dan amount als er te veel is betaald. */
    bookedAmount: numeric("booked_amount", { precision: 14, scale: 2 }).default("0").notNull(),
    bookedCosts: numeric("booked_costs", { precision: 14, scale: 2 }).default("0").notNull(),
    /** Teruggegeven of teruggeboekt via de betaaldienst. */
    returned: numeric("returned", { precision: 14, scale: 2 }).default("0").notNull(),
    /** De regel in invoicePayment. Zonder verwijzing in de database, want een testbetaling mag ongedaan worden gemaakt. */
    paymentId: uuid("payment_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique("online_payment_provider_key").on(table.provider, table.providerId),
    index("online_payment_invoice_idx").on(table.invoiceId),
    index("online_payment_status_idx").on(table.status, table.createdAt),
    foreignKey({
      name: "online_payment_invoice_fk",
      columns: [table.organizationId, table.invoiceId],
      foreignColumns: [invoice.organizationId, invoice.id],
    }).onDelete("cascade"),
  ],
);
