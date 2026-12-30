CREATE TABLE "site_redirect" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"locale" text DEFAULT 'nl' NOT NULL,
	"path" text NOT NULL,
	"page_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_redirect_path_unique" UNIQUE("locale","path")
);
--> statement-breakpoint
ALTER TABLE "site_page" ADD COLUMN "share_image" jsonb;--> statement-breakpoint
ALTER TABLE "site_settings" ADD COLUMN "allows_ai_training" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "site_settings" ADD COLUMN "google_code" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "site_settings" ADD COLUMN "bing_code" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "site_redirect" ADD CONSTRAINT "site_redirect_page_id_site_page_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."site_page"("id") ON DELETE cascade ON UPDATE no action;