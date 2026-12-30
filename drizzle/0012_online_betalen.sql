CREATE TABLE "online_payment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text NOT NULL,
	"invoice_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"provider_id" text NOT NULL,
	"is_test" boolean NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"booked_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"booked_costs" numeric(14, 2) DEFAULT '0' NOT NULL,
	"returned" numeric(14, 2) DEFAULT '0' NOT NULL,
	"payment_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "online_payment_provider_key" UNIQUE("provider","provider_id")
);
--> statement-breakpoint
CREATE TABLE "payment_account" (
	"organization_id" text NOT NULL,
	"provider" text NOT NULL,
	"secret" text NOT NULL,
	"is_test" boolean NOT NULL,
	"thank_customer" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_account_organization_id_provider_pk" PRIMARY KEY("organization_id","provider")
);
--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "pay_token" text;--> statement-breakpoint
ALTER TABLE "online_payment" ADD CONSTRAINT "online_payment_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "online_payment" ADD CONSTRAINT "online_payment_invoice_fk" FOREIGN KEY ("organization_id","invoice_id") REFERENCES "public"."invoice"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_account" ADD CONSTRAINT "payment_account_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "online_payment_invoice_idx" ON "online_payment" USING btree ("invoice_id");--> statement-breakpoint
CREATE INDEX "online_payment_status_idx" ON "online_payment" USING btree ("status","created_at");--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_pay_token_key" UNIQUE("pay_token");