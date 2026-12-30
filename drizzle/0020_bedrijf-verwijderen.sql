CREATE TABLE "organization_deletion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text NOT NULL,
	"organization_name" text NOT NULL,
	"reason" text NOT NULL,
	"delete_on" date NOT NULL,
	"reminded_days" integer,
	"announced_at" timestamp with time zone DEFAULT now() NOT NULL,
	"announced_by_name" text NOT NULL,
	"canceled_at" timestamp with time zone,
	"canceled_by_name" text DEFAULT '' NOT NULL,
	"deleted_at" timestamp with time zone,
	"deleted_by_name" text DEFAULT '' NOT NULL,
	"user_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"clean_backups" boolean DEFAULT false NOT NULL,
	"backups_cleaned_at" timestamp with time zone,
	"backups_tried_at" timestamp with time zone,
	"backups_message" text DEFAULT '' NOT NULL,
	CONSTRAINT "organization_deletion_end_check" CHECK ("organization_deletion"."canceled_at" is null or "organization_deletion"."deleted_at" is null)
);
--> statement-breakpoint
ALTER TABLE "backup" ADD COLUMN "cleaned_for" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
CREATE INDEX "organization_deletion_org_idx" ON "organization_deletion" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "organization_deletion_open_key" ON "organization_deletion" USING btree ("organization_id") WHERE "organization_deletion"."canceled_at" is null and "organization_deletion"."deleted_at" is null;