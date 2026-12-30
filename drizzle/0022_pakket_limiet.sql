ALTER TABLE "invoice" ADD COLUMN "finalized_on" date;--> statement-breakpoint
ALTER TABLE "plan_settings" ADD COLUMN "is_enabled" boolean DEFAULT false NOT NULL;