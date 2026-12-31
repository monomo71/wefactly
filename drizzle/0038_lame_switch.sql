CREATE TABLE "monitor_alert" (
	"key" text PRIMARY KEY NOT NULL,
	"level" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"mailed_at" timestamp with time zone
);
