CREATE TABLE "product" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text NOT NULL,
	"number" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"group_id" uuid,
	"price_excl" numeric(12, 4) NOT NULL,
	"price_incl" numeric(12, 2) NOT NULL,
	"price_basis" text DEFAULT 'excl' NOT NULL,
	"vat_rate" integer NOT NULL,
	"max_quantity" integer,
	"image_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_org_id_key" UNIQUE("organization_id","id"),
	CONSTRAINT "product_org_number_key" UNIQUE("organization_id","number"),
	CONSTRAINT "product_image_key" UNIQUE("image_id")
);
--> statement-breakpoint
CREATE TABLE "product_group" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_group_org_id_key" UNIQUE("organization_id","id")
);
--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_group_fk" FOREIGN KEY ("organization_id","group_id") REFERENCES "public"."product_group"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_group" ADD CONSTRAINT "product_group_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "product_group_idx" ON "product" USING btree ("group_id");--> statement-breakpoint
CREATE UNIQUE INDEX "product_group_org_name_key" ON "product_group" USING btree ("organization_id",lower("name"));