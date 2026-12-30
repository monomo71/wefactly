ALTER TABLE "payment_account" ALTER COLUMN "thank_customer" SET DEFAULT true;--> statement-breakpoint
-- Bedanken stond eerst standaard uit, waardoor klanten na een online betaling niets hoorden.
UPDATE "payment_account" SET "thank_customer" = true;
