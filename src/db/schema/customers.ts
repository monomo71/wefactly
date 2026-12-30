import { sql } from "drizzle-orm";
import { boolean, foreignKey, index, integer, pgTable, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { organization } from "./auth";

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

export const customerGroup = pgTable(
  "customer_group",
  { id: uuid("id").primaryKey().defaultRandom(), organizationId: organizationId(), name: text("name").notNull(), ...timestamps },
  (table) => [
    unique("customer_group_org_id_key").on(table.organizationId, table.id),
    uniqueIndex("customer_group_org_name_key").on(table.organizationId, sql`lower(${table.name})`),
  ],
);

export const customer = pgTable(
  "customer",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: organizationId(),
    /** Zichtbaar klantnummer. Verwijs in andere tabellen altijd naar `id`. */
    number: text("number").notNull(),
    name: text("name").notNull(),
    /** Een particulier krijgt nooit herinnerings- of aanmaningskosten. Bij twijfel dus particulier. */
    kind: text("kind", { enum: ["business", "consumer"] }).default("consumer").notNull(),
    groupId: uuid("group_id"),
    email: text("email").default("").notNull(),
    /** Facturen gaan hierheen als dit is ingevuld, bijvoorbeeld de boekhouding. */
    invoiceEmail: text("invoice_email").default("").notNull(),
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
    /** Leeg betekent: de standaard betaaltermijn van de organisatie. */
    paymentTermDays: integer("payment_term_days"),
    /** Uit: deze klant krijgt alleen herinneringen die je zelf verstuurt. */
    autoReminders: boolean("auto_reminders").default(true).notNull(),
    notes: text("notes").default("").notNull(),
    ...timestamps,
  },
  (table) => [
    unique("customer_org_id_key").on(table.organizationId, table.id),
    unique("customer_org_number_key").on(table.organizationId, table.number),
    index("customer_group_idx").on(table.groupId),
    // De organisatie zit in de sleutel, zodat een klant nooit bij een groep van een ander bedrijf kan horen.
    foreignKey({
      name: "customer_group_fk",
      columns: [table.organizationId, table.groupId],
      foreignColumns: [customerGroup.organizationId, customerGroup.id],
    }),
  ],
);

export const customerContact = pgTable(
  "customer_contact",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: organizationId(),
    customerId: uuid("customer_id").notNull(),
    name: text("name").notNull(),
    jobTitle: text("job_title").default("").notNull(),
    email: text("email").default("").notNull(),
    phone: text("phone").default("").notNull(),
    mobile: text("mobile").default("").notNull(),
    notes: text("notes").default("").notNull(),
    isPrimary: boolean("is_primary").default(false).notNull(),
    position: integer("position").default(0).notNull(),
    ...timestamps,
  },
  (table) => [
    index("customer_contact_customer_idx").on(table.customerId),
    uniqueIndex("customer_contact_primary_key").on(table.customerId).where(sql`${table.isPrimary}`),
    foreignKey({
      name: "customer_contact_customer_fk",
      columns: [table.organizationId, table.customerId],
      foreignColumns: [customer.organizationId, customer.id],
    }).onDelete("cascade"),
  ],
);
