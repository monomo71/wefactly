CREATE TABLE "billing_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"seller_id" text,
	"secret" text NOT NULL,
	"is_test" boolean NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "billing_settings_single_check" CHECK ("billing_settings"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "subscription" (
	"organization_id" text PRIMARY KEY NOT NULL,
	"is_test" boolean NOT NULL,
	"provider_customer_id" text,
	"mandate_id" text,
	"customer_id" uuid,
	"plan_id" text,
	"paid_until" date,
	"renew_plan_id" text,
	"renew_term" text,
	"renew_amount" integer,
	"canceled_at" timestamp with time zone,
	"renewal_failed_at" timestamp with time zone,
	"noticed_for" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscription_paid_check" CHECK (("subscription"."paid_until" is null) or ("subscription"."plan_id" is not null)),
	CONSTRAINT "subscription_renew_check" CHECK (num_nonnulls("subscription"."renew_plan_id", "subscription"."renew_term", "subscription"."renew_amount") in (0, 3))
);
--> statement-breakpoint
CREATE TABLE "subscription_payment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text NOT NULL,
	"plan_id" text NOT NULL,
	"term" text NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"provider_id" text NOT NULL,
	"is_test" boolean NOT NULL,
	"amount_excl" integer NOT NULL,
	"amount_incl" integer NOT NULL,
	"vat_rate" integer NOT NULL,
	"period_start" date,
	"period_end" date,
	"returned" integer DEFAULT 0 NOT NULL,
	"seller_id" text,
	"invoice_id" uuid,
	"booking_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscription_payment_provider_key" UNIQUE("provider_id")
);
--> statement-breakpoint
ALTER TABLE "billing_settings" ADD CONSTRAINT "billing_settings_seller_id_organization_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_plan_id_plan_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plan"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_renew_plan_id_plan_id_fk" FOREIGN KEY ("renew_plan_id") REFERENCES "public"."plan"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_payment" ADD CONSTRAINT "subscription_payment_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription_payment" ADD CONSTRAINT "subscription_payment_plan_id_plan_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plan"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "subscription_payment_org_idx" ON "subscription_payment" USING btree ("organization_id","created_at");--> statement-breakpoint
CREATE INDEX "subscription_payment_status_idx" ON "subscription_payment" USING btree ("status","created_at");