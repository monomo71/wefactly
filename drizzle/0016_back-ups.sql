CREATE TABLE "backup" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"file_name" text NOT NULL,
	"kind" text NOT NULL,
	"status" text NOT NULL,
	"message" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"checked_at" timestamp with time zone,
	"size_bytes" bigint DEFAULT 0 NOT NULL,
	"sha256" text DEFAULT '' NOT NULL,
	"app_version" text DEFAULT '' NOT NULL,
	"contents" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_local" boolean DEFAULT false NOT NULL,
	"remote" text DEFAULT 'none' NOT NULL,
	"remote_message" text DEFAULT '' NOT NULL,
	"created_by_name" text DEFAULT '' NOT NULL,
	CONSTRAINT "backup_file_name_unique" UNIQUE("file_name")
);
--> statement-breakpoint
CREATE TABLE "backup_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"automatic" boolean DEFAULT true NOT NULL,
	"hour" integer DEFAULT 3 NOT NULL,
	"keep_daily" integer DEFAULT 7 NOT NULL,
	"keep_weekly" integer DEFAULT 4 NOT NULL,
	"keep_monthly" integer DEFAULT 12 NOT NULL,
	"remote_enabled" boolean DEFAULT false NOT NULL,
	"remote_endpoint" text DEFAULT '' NOT NULL,
	"remote_region" text DEFAULT '' NOT NULL,
	"remote_bucket" text DEFAULT '' NOT NULL,
	"remote_folder" text DEFAULT 'wefactly' NOT NULL,
	"remote_key_id" text DEFAULT '' NOT NULL,
	"remote_secret" text DEFAULT '' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "backup_settings_single_check" CHECK ("backup_settings"."id" = 1),
	CONSTRAINT "backup_settings_hour_check" CHECK ("backup_settings"."hour" between 0 and 23),
	CONSTRAINT "backup_settings_keep_check" CHECK ("backup_settings"."keep_daily" >= 1 and "backup_settings"."keep_weekly" >= 0 and "backup_settings"."keep_monthly" >= 0)
);
--> statement-breakpoint
ALTER TABLE "platform_settings" ADD COLUMN "automation_paused_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "backup_created_idx" ON "backup" USING btree ("created_at");