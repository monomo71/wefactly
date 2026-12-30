import { sql } from "drizzle-orm";
import { boolean, check, foreignKey, index, integer, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

import { organization, user } from "./auth";
import { invoice } from "./invoices";

const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();

/** Waarmee mail wordt verstuurd. Zonder organisatie is het de mail van weFactly zelf, zoals wachtwoord vergeten. */
export const mailAccount = pgTable(
  "mail_account",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
    /** `newsletter` is een apart adres voor nieuwsbrieven. Zonder zo'n rij gaan ze via `main`. */
    purpose: text("purpose", { enum: ["main", "newsletter"] }).default("main").notNull(),
    provider: text("provider", { enum: ["google", "microsoft", "other"] }).notNull(),
    fromName: text("from_name").notNull(),
    fromEmail: text("from_email").notNull(),
    host: text("host").default("").notNull(),
    port: integer("port").default(465).notNull(),
    security: text("security", { enum: ["tls", "starttls", "none"] }).default("tls").notNull(),
    username: text("username").default("").notNull(),
    /** Versleuteld wachtwoord, of bij Microsoft het versleutelde token. Gaat nooit naar de browser. */
    secret: text("secret").default("").notNull(),
    copyToSelf: boolean("copy_to_self").default(false).notNull(),
    /** Waar antwoorden heen gaan. Leeg is naar de afzender. */
    replyTo: text("reply_to").default("").notNull(),
    updatedAt: updatedAt(),
  },
  (table) => [unique("mail_account_org_purpose_key").on(table.organizationId, table.purpose).nullsNotDistinct()],
);

/** Eigen tekst van een mail. Zonder rij geldt de standaardtekst uit lib/mail/templates.ts. */
export const mailTemplate = pgTable(
  "mail_template",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Leeg bij de mails van weFactly zelf. */
    organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    updatedAt: updatedAt(),
  },
  (table) => [unique("mail_template_org_kind_key").on(table.organizationId, table.kind).nullsNotDistinct()],
);

/** Kleuren van de mails. */
export const mailStyle = pgTable(
  "mail_style",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: text("organization_id").references(() => organization.id, { onDelete: "cascade" }),
    accentColor: text("accent_color").notNull(),
    backgroundColor: text("background_color").notNull(),
    showLogo: boolean("show_logo").default(true).notNull(),
    updatedAt: updatedAt(),
  },
  (table) => [unique("mail_style_org_key").on(table.organizationId).nullsNotDistinct()],
);

/** Instellingen van heel weFactly. Er is altijd hoogstens één rij. */
export const platformSettings = pgTable(
  "platform_settings",
  {
    id: integer("id").primaryKey().default(1),
    /** Nieuwe gebruikers bevestigen eerst hun e-mailadres. Geldt alleen als er mail is ingesteld. */
    requireVerification: boolean("require_verification").default(true).notNull(),
    /** Of iedereen een account mag maken. Dicht: alleen met een uitnodiging. */
    registrationOpen: boolean("registration_open").default(true).notNull(),
    microsoftClientId: text("microsoft_client_id").default("").notNull(),
    microsoftSecret: text("microsoft_secret").default("").notNull(),
    microsoftTenant: text("microsoft_tenant").default("common").notNull(),
    /** Na het terugzetten van een back-up gaat er niets automatisch de deur uit, tot de beheerder dat weer aanzet. */
    automationPausedAt: timestamp("automation_paused_at", { withTimezone: true }),
    /** Na zoveel maanden zonder inloggen krijgt een bedrijf bericht. 0 is uit. */
    inactiveMonths: integer("inactive_months").default(12).notNull(),
    /** Zoveel dagen heeft het bedrijf daarna om te reageren. */
    inactiveResponseDays: integer("inactive_response_days").default(30).notNull(),
    updatedAt: updatedAt(),
  },
  (table) => [check("platform_settings_single_check", sql`${table.id} = 1`)],
);

/** Logboek van mails van een organisatie. Regels worden nooit gewijzigd. */
export const mailMessage = pgTable(
  "mail_message",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["quote", "invoice", "invitation"] }).notNull(),
    /** Welke tekst is gebruikt, bijvoorbeeld "reminder1". Leeg bij oudere mails en uitnodigingen. */
    template: text("template").default("").notNull(),
    /** Zonder verwijzing in de database: een verwijderde offerte mag het logboek niet meenemen. */
    quoteId: uuid("quote_id"),
    invoiceId: uuid("invoice_id"),
    documentNumber: text("document_number").default("").notNull(),
    status: text("status", { enum: ["sent", "failed"] }).default("sent").notNull(),
    fromAddress: text("from_address").default("").notNull(),
    recipients: text("recipients").notNull(),
    /** Adressen die de mailserver weigerde terwijl andere wel zijn aangenomen. */
    rejected: text("rejected").default("").notNull(),
    subject: text("subject").notNull(),
    body: text("body").default("").notNull(),
    attachmentName: text("attachment_name").default("").notNull(),
    /** SHA-256 van de bewaarde pdf. Leeg als er geen is bewaard. */
    attachmentHash: text("attachment_hash").default("").notNull(),
    messageId: text("message_id").default("").notNull(),
    serverResponse: text("server_response").default("").notNull(),
    error: text("error").default("").notNull(),
    /** Naam van toen, ook als de gebruiker later is verwijderd. */
    sentByName: text("sent_by_name").default("").notNull(),
    sentBy: text("sent_by").references(() => user.id, { onDelete: "set null" }),
    sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("mail_message_org_idx").on(table.organizationId, table.kind, table.sentAt),
    index("mail_message_quote_idx").on(table.quoteId),
    index("mail_message_invoice_idx").on(table.invoiceId),
    foreignKey({
      name: "mail_message_invoice_fk",
      columns: [table.organizationId, table.invoiceId],
      foreignColumns: [invoice.organizationId, invoice.id],
    }).onDelete("cascade"),
  ],
);
