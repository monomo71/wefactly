CREATE TABLE "notification" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" text NOT NULL,
	"kind" text NOT NULL,
	"subject_key" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"href" text NOT NULL,
	"actor_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_subject_key" UNIQUE("organization_id","kind","subject_key")
);
--> statement-breakpoint
CREATE TABLE "notification_read" (
	"notification_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"read_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_read_notification_id_user_id_pk" PRIMARY KEY("notification_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "mail_message" DROP CONSTRAINT "mail_message_quote_fk";
--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "invoice_email" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "mail_message" ADD COLUMN "document_number" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "mail_message" ADD COLUMN "status" text DEFAULT 'sent' NOT NULL;--> statement-breakpoint
ALTER TABLE "mail_message" ADD COLUMN "from_address" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "mail_message" ADD COLUMN "rejected" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "mail_message" ADD COLUMN "body" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "mail_message" ADD COLUMN "attachment_name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "mail_message" ADD COLUMN "attachment_hash" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "mail_message" ADD COLUMN "message_id" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "mail_message" ADD COLUMN "server_response" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "mail_message" ADD COLUMN "error" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "mail_message" ADD COLUMN "sent_by_name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_read" ADD CONSTRAINT "notification_read_notification_id_notification_id_fk" FOREIGN KEY ("notification_id") REFERENCES "public"."notification"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_read" ADD CONSTRAINT "notification_read_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notification_org_idx" ON "notification" USING btree ("organization_id","created_at");--> statement-breakpoint
UPDATE "mail_message" SET "document_number" = "quote"."number" FROM "quote" WHERE "quote"."id" = "mail_message"."quote_id" AND "quote"."organization_id" = "mail_message"."organization_id";--> statement-breakpoint
UPDATE "mail_message" SET "document_number" = "invoice"."number" FROM "invoice" WHERE "invoice"."id" = "mail_message"."invoice_id" AND "invoice"."organization_id" = "mail_message"."organization_id" AND "invoice"."number" IS NOT NULL;--> statement-breakpoint
UPDATE "mail_message" SET "sent_by_name" = "user"."name" FROM "user" WHERE "user"."id" = "mail_message"."sent_by";
