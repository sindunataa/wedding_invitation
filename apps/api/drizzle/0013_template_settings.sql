CREATE TABLE "template_settings" (
	"template_id" text PRIMARY KEY NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid
);
--> statement-breakpoint
ALTER TABLE "template_settings" ADD CONSTRAINT "template_settings_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Template audit 2026-12-08: the four Phase 5 templates (5 sections, no photo or widget slots) leave the gallery.
INSERT INTO "template_settings" ("template_id", "is_active") VALUES
	('sekar-jagad', false),
	('beton', false),
	('sunyi', false),
	('huruf', false)
ON CONFLICT ("template_id") DO NOTHING;
