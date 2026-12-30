CREATE TABLE "invoice_payment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text NOT NULL,
	"invoice_id" uuid NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"costs" numeric(14, 2) DEFAULT '0' NOT NULL,
	"paid_on" date NOT NULL,
	"method" text NOT NULL,
	"created_by_name" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoice_reminder" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text NOT NULL,
	"invoice_id" uuid NOT NULL,
	"term" text NOT NULL,
	"step" text NOT NULL,
	"state" text DEFAULT 'sending' NOT NULL,
	"channel" text NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"costs" numeric(14, 2) DEFAULT '0' NOT NULL,
	"is_automatic" boolean DEFAULT false NOT NULL,
	"sent_on" date NOT NULL,
	"created_by_name" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reminder_settings" (
	"organization_id" text PRIMARY KEY NOT NULL,
	"automatic" boolean DEFAULT false NOT NULL,
	"send_hour" integer DEFAULT 9 NOT NULL,
	"reminder1_days" integer,
	"reminder2_days" integer,
	"notice1_days" integer,
	"notice2_days" integer,
	"reminder2_costs" numeric(12, 2) DEFAULT 0 NOT NULL,
	"notice1_costs" numeric(12, 2) DEFAULT 0 NOT NULL,
	"notice2_costs" numeric(12, 2) DEFAULT 0 NOT NULL,
	"quotes_automatic" boolean DEFAULT false NOT NULL,
	"quote_days_before" integer DEFAULT 3 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "kind" text DEFAULT 'consumer' NOT NULL;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "auto_reminders" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "deposit_percent" integer;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "deposit_term_days" integer;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "deposit_due_date" date;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "deposit_amount" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "paid_total" numeric(14, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "mail_message" ADD COLUMN "template" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "quote" ADD COLUMN "reminded_for" date;--> statement-breakpoint
ALTER TABLE "invoice_payment" ADD CONSTRAINT "invoice_payment_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_payment" ADD CONSTRAINT "invoice_payment_invoice_fk" FOREIGN KEY ("organization_id","invoice_id") REFERENCES "public"."invoice"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_reminder" ADD CONSTRAINT "invoice_reminder_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_reminder" ADD CONSTRAINT "invoice_reminder_invoice_fk" FOREIGN KEY ("organization_id","invoice_id") REFERENCES "public"."invoice"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminder_settings" ADD CONSTRAINT "reminder_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "invoice_payment_invoice_idx" ON "invoice_payment" USING btree ("invoice_id");--> statement-breakpoint
CREATE INDEX "invoice_reminder_invoice_idx" ON "invoice_reminder" USING btree ("invoice_id");--> statement-breakpoint
CREATE UNIQUE INDEX "invoice_reminder_sending_key" ON "invoice_reminder" USING btree ("invoice_id") WHERE "invoice_reminder"."state" = 'sending';--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_deposit_check" CHECK (num_nonnulls("invoice"."deposit_percent", "invoice"."deposit_term_days", "invoice"."deposit_due_date", "invoice"."deposit_amount") in (0, 4));--> statement-breakpoint
-- Een factuur van nul euro is meteen voldaan.
UPDATE "invoice" SET "settled_on" = "invoice_date", "settled_by" = 'payment' WHERE "status" = 'final' AND "settled_on" IS NULL AND "total_incl" = 0;--> statement-breakpoint
-- Wat al betaald of verrekend was, krijgt een regel voor het hele bedrag.
INSERT INTO "invoice_payment" ("organization_id", "invoice_id", "amount", "paid_on", "method")
SELECT "organization_id", "id", "total_incl", "settled_on", CASE WHEN "settled_by" = 'credit' THEN 'credit' ELSE 'bank' END
FROM "invoice" WHERE "settled_on" IS NOT NULL AND "total_incl" <> 0;--> statement-breakpoint
-- Een creditfactuur op een deel van een open factuur wordt nu ook verrekend.
INSERT INTO "invoice_payment" ("organization_id", "invoice_id", "amount", "paid_on", "method")
SELECT "credit"."organization_id", side."id", side."amount", "credit"."invoice_date", 'credit'
FROM "invoice" AS "credit"
JOIN "invoice" AS "original" ON "original"."id" = "credit"."credits_invoice_id" AND "original"."organization_id" = "credit"."organization_id"
CROSS JOIN LATERAL (VALUES ("credit"."id", "credit"."total_incl"), ("original"."id", -"credit"."total_incl")) AS side("id", "amount")
WHERE "credit"."status" = 'final' AND "credit"."settled_on" IS NULL AND "original"."settled_on" IS NULL;--> statement-breakpoint
UPDATE "invoice" SET "paid_total" = paid."total" FROM (SELECT "invoice_id", sum("amount") AS "total" FROM "invoice_payment" GROUP BY "invoice_id") AS paid WHERE paid."invoice_id" = "invoice"."id";--> statement-breakpoint
UPDATE "invoice" SET "settled_on" = "invoice_date", "settled_by" = 'credit' WHERE "status" = 'final' AND "settled_on" IS NULL AND "credits_invoice_id" IS NOT NULL AND "paid_total" = "total_incl";
