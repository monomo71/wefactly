CREATE TABLE "platform_visit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text NOT NULL,
	"session_id" text NOT NULL,
	"admin_id" text,
	"admin_name" text NOT NULL,
	"reason" text NOT NULL,
	"can_edit" boolean DEFAULT false NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	CONSTRAINT "platform_visit_reason_check" CHECK ("platform_visit"."reason" <> '')
);
--> statement-breakpoint
ALTER TABLE "subscription" ADD COLUMN "grace_until" date;--> statement-breakpoint
ALTER TABLE "subscription" ADD COLUMN "grace_step" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "plan_settings" ADD COLUMN "grace_days" integer DEFAULT 14 NOT NULL;--> statement-breakpoint
ALTER TABLE "platform_visit" ADD CONSTRAINT "platform_visit_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_visit" ADD CONSTRAINT "platform_visit_admin_id_user_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "platform_visit_org_idx" ON "platform_visit" USING btree ("organization_id","started_at");--> statement-breakpoint
CREATE INDEX "platform_visit_session_idx" ON "platform_visit" USING btree ("session_id");--> statement-breakpoint
ALTER TABLE "plan_settings" ADD CONSTRAINT "plan_settings_grace_check" CHECK ("plan_settings"."grace_days" between 0 and 60);