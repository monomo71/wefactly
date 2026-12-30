CREATE TABLE "site_category" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"locale" text DEFAULT 'nl' NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_category_name_unique" UNIQUE("locale","kind","name")
);
--> statement-breakpoint
CREATE TABLE "site_question" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"locale" text DEFAULT 'nl' NOT NULL,
	"translation_key" uuid DEFAULT gen_random_uuid() NOT NULL,
	"category_id" uuid,
	"question" text NOT NULL,
	"answer" text NOT NULL,
	"more_href" text DEFAULT '' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"helped_count" integer DEFAULT 0 NOT NULL,
	"not_helped_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_question_translation_unique" UNIQUE("translation_key","locale")
);
--> statement-breakpoint
ALTER TABLE "site_page" ADD COLUMN "category_id" uuid;--> statement-breakpoint
ALTER TABLE "site_page" ADD COLUMN "position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "site_page" ADD COLUMN "summary" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "site_page" ADD COLUMN "cover" jsonb;--> statement-breakpoint
ALTER TABLE "site_page" ADD COLUMN "author_name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "site_page" ADD COLUMN "posted_on" date;--> statement-breakpoint
ALTER TABLE "site_page" ADD COLUMN "search_text" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "site_page" ADD COLUMN "helped_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "site_page" ADD COLUMN "not_helped_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "site_question" ADD CONSTRAINT "site_question_category_id_site_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."site_category"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_page" ADD CONSTRAINT "site_page_category_id_site_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."site_category"("id") ON DELETE set null ON UPDATE no action;