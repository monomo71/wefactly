ALTER TABLE "member" ADD COLUMN "last_active_at" timestamp with time zone;--> statement-breakpoint
-- Bestaande gebruikers krijgen het moment van hun laatste sessie.
UPDATE "member" SET "last_active_at" = (SELECT max("updated_at") FROM "session" WHERE "session"."user_id" = "member"."user_id" AND "session"."active_organization_id" = "member"."organization_id");
