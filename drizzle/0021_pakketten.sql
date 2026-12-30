CREATE TABLE "module_price" (
	"module_key" text PRIMARY KEY NOT NULL,
	"year_price" integer DEFAULT 0 NOT NULL,
	"is_for_sale" boolean DEFAULT false NOT NULL,
	CONSTRAINT "module_price_check" CHECK ("module_price"."year_price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "plan" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"year_price" integer DEFAULT 0 NOT NULL,
	"invoice_limit" integer,
	"min_modules" integer DEFAULT 0 NOT NULL,
	"free_modules" integer DEFAULT 0 NOT NULL,
	"modules" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_public" boolean DEFAULT false NOT NULL,
	"position" integer DEFAULT 100 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plan_price_check" CHECK ("plan"."year_price" >= 0),
	CONSTRAINT "plan_limit_check" CHECK ("plan"."invoice_limit" is null or "plan"."invoice_limit" >= 1),
	CONSTRAINT "plan_bundle_check" CHECK ("plan"."kind" <> 'bundle' or ("plan"."free_modules" >= 1 and "plan"."min_modules" > "plan"."free_modules")),
	CONSTRAINT "plan_custom_check" CHECK ("plan"."kind" <> 'custom' or not "plan"."is_public")
);
--> statement-breakpoint
CREATE TABLE "plan_gift" (
	"organization_id" text PRIMARY KEY NOT NULL,
	"plan_id" text NOT NULL,
	"until" date,
	"note" text DEFAULT '' NOT NULL,
	"given_at" timestamp with time zone DEFAULT now() NOT NULL,
	"given_by_name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plan_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"quarter_percent" integer DEFAULT 5 NOT NULL,
	"quarter_costs" integer DEFAULT 35 NOT NULL,
	"month_percent" integer DEFAULT 10 NOT NULL,
	"month_costs" integer DEFAULT 35 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plan_settings_single_check" CHECK ("plan_settings"."id" = 1),
	CONSTRAINT "plan_settings_amounts_check" CHECK ("plan_settings"."quarter_percent" >= 0 and "plan_settings"."quarter_costs" >= 0 and "plan_settings"."month_percent" >= 0 and "plan_settings"."month_costs" >= 0)
);
--> statement-breakpoint
ALTER TABLE "plan_gift" ADD CONSTRAINT "plan_gift_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_gift" ADD CONSTRAINT "plan_gift_plan_id_plan_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plan"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
INSERT INTO "plan" ("id", "kind", "name", "description", "year_price", "invoice_limit", "min_modules", "free_modules", "is_public", "position") VALUES
	('free', 'free', 'Gratis', 'Om te beginnen. Tot en met 5 facturen per maand.', 0, 5, 0, 0, true, 10),
	('basic', 'basic', 'Basis', 'Onbeperkt factureren. Losse modules kies je erbij.', 1200, null, 0, 0, true, 20),
	('bundle', 'bundle', 'Bundel', 'Stel je eigen bundel samen vanaf 3 modules. De goedkoopste is gratis.', 1200, null, 3, 1, false, 30),
	('bundle-plus', 'bundle', 'Bundel Plus', 'Stel je eigen bundel samen vanaf 6 modules. De 2 goedkoopste zijn gratis.', 1200, null, 6, 2, false, 40),
	('all', 'all', 'Alles', 'Alle modules, ook de modules die er later bijkomen.', 0, null, 0, 0, false, 50);
