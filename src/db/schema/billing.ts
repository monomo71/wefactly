import { sql } from "drizzle-orm";
import { boolean, check, date, index, integer, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

import { organization } from "./auth";
import { plan } from "./plans";

const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();

const term = (name: string) => text(name, { enum: ["year", "quarter", "month"] });

/** Hoe de eigenaar van weFactly zelf betaald krijgt. Er is altijd hoogstens één rij. Staat los van paymentAccount, dat is van een bedrijf. */
export const billingSettings = pgTable(
  "billing_settings",
  {
    id: integer("id").primaryKey().default(1),
    /** Het eigen bedrijf waarin de facturen voor de pakketten komen. */
    sellerId: text("seller_id").references(() => organization.id, { onDelete: "set null" }),
    /** Versleutelde API-sleutel. Gaat nooit naar de browser. */
    secret: text("secret").notNull(),
    isTest: boolean("is_test").notNull(),
    updatedAt: updatedAt(),
  },
  (table) => [check("billing_settings_single_check", sql`${table.id} = 1`)],
);

/** Het betaalde pakket van een bedrijf. De rij ontstaat bij de eerste poging; pas met paidUntil is er betaald. */
export const subscription = pgTable(
  "subscription",
  {
    organizationId: text("organization_id")
      .primaryKey()
      .references(() => organization.id, { onDelete: "cascade" }),
    isTest: boolean("is_test").notNull(),
    /** Nummers bij Mollie. Met de machtiging mag er automatisch worden afgeschreven. */
    providerCustomerId: text("provider_customer_id"),
    mandateId: text("mandate_id"),
    /** De klant in het eigen bedrijf van de beheerder. Zonder verwijzing in de database, want dat bedrijf kan wisselen. */
    customerId: uuid("customer_id"),
    planId: text("plan_id").references(() => plan.id, { onDelete: "restrict" }),
    /** Tot en met deze dag is er betaald. */
    paidUntil: date("paid_until"),
    /** Waarmee er wordt verlengd. Het bedrag staat vast, zodat een nieuwe prijs in Beheer lopende klanten niet verrast. */
    renewPlanId: text("renew_plan_id").references(() => plan.id, { onDelete: "restrict" }),
    renewTerm: term("renew_term"),
    /** In centen, exclusief btw. */
    renewAmount: integer("renew_amount"),
    canceledAt: timestamp("canceled_at", { withTimezone: true }),
    /** De automatische betaling is mislukt of teruggeboekt. Leeg na een nieuwe betaling. */
    renewalFailedAt: timestamp("renewal_failed_at", { withTimezone: true }),
    /** Tot en met deze dag houdt het bedrijf het pakket na een mislukte betaling. Leeg betekent: geen uitstel. */
    graceUntil: date("grace_until"),
    /** Wat er na een mislukte betaling al is verstuurd: 0 het eerste bericht, 1 halverwege, 2 op de laatste dag, 3 het pakket is gestopt. */
    graceStep: integer("grace_step").default(0).notNull(),
    /** Voor deze paidUntil is de verlenging al per mail aangekondigd. */
    noticedFor: date("noticed_for"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: updatedAt(),
  },
  (table) => [
    check("subscription_paid_check", sql`(${table.paidUntil} is null) or (${table.planId} is not null)`),
    check("subscription_renew_check", sql`num_nonnulls(${table.renewPlanId}, ${table.renewTerm}, ${table.renewAmount}) in (0, 3)`),
  ],
);

/** Elke betaling voor een pakket, ook als die niet is gelukt. Bedragen in centen. */
export const subscriptionPayment = pgTable(
  "subscription_payment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    planId: text("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "restrict" }),
    term: term("term").notNull(),
    /** First betaalt de klant zelf en geeft de machtiging. Recurring wordt automatisch afgeschreven. */
    kind: text("kind", { enum: ["first", "recurring"] }).notNull(),
    status: text("status", { enum: ["open", "paid", "failed"] }).default("open").notNull(),
    providerId: text("provider_id").notNull(),
    isTest: boolean("is_test").notNull(),
    amountExcl: integer("amount_excl").notNull(),
    amountIncl: integer("amount_incl").notNull(),
    vatRate: integer("vat_rate").notNull(),
    /** De betaalde periode, beide dagen meegerekend. Bij de eerste betaling pas bekend als er is betaald. */
    periodStart: date("period_start"),
    periodEnd: date("period_end"),
    /** Teruggegeven of teruggeboekt via Mollie. */
    returned: integer("returned").default(0).notNull(),
    /** De factuur in het eigen bedrijf van de beheerder, en de betaling daarop. Zonder verwijzing in de database. */
    sellerId: text("seller_id"),
    invoiceId: uuid("invoice_id"),
    bookingId: uuid("booking_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique("subscription_payment_provider_key").on(table.providerId),
    index("subscription_payment_org_idx").on(table.organizationId, table.createdAt),
    index("subscription_payment_status_idx").on(table.status, table.createdAt),
  ],
);
