CREATE TABLE "administration_export" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text NOT NULL,
	"year" integer,
	"status" text DEFAULT 'running' NOT NULL,
	"by_platform" boolean DEFAULT false NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"documents" integer DEFAULT 0 NOT NULL,
	"documents_done" integer DEFAULT 0 NOT NULL,
	"documents_failed" integer DEFAULT 0 NOT NULL,
	"size_bytes" bigint DEFAULT 0 NOT NULL,
	"created_by" text,
	"created_by_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "administration_export_reason_check" CHECK (not "administration_export"."by_platform" or "administration_export"."reason" <> '')
);
--> statement-breakpoint
ALTER TABLE "administration_export" ADD CONSTRAINT "administration_export_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "administration_export" ADD CONSTRAINT "administration_export_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "administration_export_org_idx" ON "administration_export" USING btree ("organization_id","created_at");