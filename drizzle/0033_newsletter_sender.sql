ALTER TABLE "mail_account" DROP CONSTRAINT "mail_account_org_key";--> statement-breakpoint
ALTER TABLE "mail_account" ADD COLUMN "purpose" text DEFAULT 'main' NOT NULL;--> statement-breakpoint
ALTER TABLE "mail_account" ADD COLUMN "reply_to" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "mail_account" ADD CONSTRAINT "mail_account_org_purpose_key" UNIQUE NULLS NOT DISTINCT("organization_id","purpose");