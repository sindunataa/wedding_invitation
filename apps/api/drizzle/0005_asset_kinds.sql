ALTER TABLE "assets" ALTER COLUMN "thumb_key" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "assets" ADD COLUMN "kind" text DEFAULT 'image' NOT NULL;