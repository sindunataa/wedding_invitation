ALTER TABLE "weddings" ADD COLUMN "preview_token" text;--> statement-breakpoint
ALTER TABLE "weddings" ADD COLUMN "preview_expires_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "weddings_preview_token_unique" ON "weddings" USING btree ("preview_token");