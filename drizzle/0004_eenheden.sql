CREATE TABLE "product_unit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_unit_org_id_key" UNIQUE("organization_id","id")
);
--> statement-breakpoint
ALTER TABLE "product" ADD COLUMN "unit_id" uuid;--> statement-breakpoint
ALTER TABLE "product_unit" ADD CONSTRAINT "product_unit_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "product_unit_org_name_key" ON "product_unit" USING btree ("organization_id",lower("name"));--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_unit_fk" FOREIGN KEY ("organization_id","unit_id") REFERENCES "public"."product_unit"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "product_unit_idx" ON "product" USING btree ("unit_id");--> statement-breakpoint
-- Bestaande organisaties krijgen dezelfde starteenheden als nieuwe.
INSERT INTO "product_unit" ("organization_id", "name")
SELECT "organization"."id", "eenheid"."name" FROM "organization" CROSS JOIN (VALUES ('stuk'), ('uur'), ('dag'), ('maand'), ('meter'), ('m²'), ('kg'), ('km')) AS "eenheid"("name");
