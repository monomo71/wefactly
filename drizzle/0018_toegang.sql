CREATE TABLE "organization_restriction" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text NOT NULL,
	"kind" text NOT NULL,
	"reason" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_by_name" text NOT NULL,
	"ended_at" timestamp with time zone,
	"ended_by_name" text DEFAULT '' NOT NULL,
	CONSTRAINT "organization_restriction_reason_check" CHECK ("organization_restriction"."reason" <> '')
);
--> statement-breakpoint
ALTER TABLE "organization_restriction" ADD CONSTRAINT "organization_restriction_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "organization_restriction_org_idx" ON "organization_restriction" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "organization_restriction_active_key" ON "organization_restriction" USING btree ("organization_id") WHERE "organization_restriction"."ended_at" is null;