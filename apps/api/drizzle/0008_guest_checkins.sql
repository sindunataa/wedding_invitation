CREATE TYPE "public"."checkin_method" AS ENUM('qr', 'search', 'walk_in');--> statement-breakpoint
CREATE TABLE "guest_checkins" (
	"guest_id" uuid PRIMARY KEY NOT NULL,
	"wedding_id" uuid NOT NULL,
	"pax" integer NOT NULL,
	"method" "checkin_method" NOT NULL,
	"usher_access_id" uuid,
	"checked_in_by" uuid,
	"note" text,
	"checked_in_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guest_checkins_pax_check" CHECK ("guest_checkins"."pax" BETWEEN 1 AND 50)
);
--> statement-breakpoint
CREATE TABLE "usher_accesses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wedding_id" uuid NOT NULL,
	"label" text NOT NULL,
	"token_hash" text NOT NULL,
	"pin_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"last_used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usher_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"usher_access_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "guests" ADD COLUMN "checkin_code" text;--> statement-breakpoint
-- Existing guests get a code before the column becomes NOT NULL (hex from gen_random_uuid, no extension needed).
UPDATE "guests" SET "checkin_code" = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)) WHERE "checkin_code" IS NULL;--> statement-breakpoint
ALTER TABLE "guests" ALTER COLUMN "checkin_code" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "guest_checkins" ADD CONSTRAINT "guest_checkins_guest_id_guests_id_fk" FOREIGN KEY ("guest_id") REFERENCES "public"."guests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guest_checkins" ADD CONSTRAINT "guest_checkins_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guest_checkins" ADD CONSTRAINT "guest_checkins_usher_access_id_usher_accesses_id_fk" FOREIGN KEY ("usher_access_id") REFERENCES "public"."usher_accesses"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guest_checkins" ADD CONSTRAINT "guest_checkins_checked_in_by_users_id_fk" FOREIGN KEY ("checked_in_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usher_accesses" ADD CONSTRAINT "usher_accesses_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usher_sessions" ADD CONSTRAINT "usher_sessions_usher_access_id_usher_accesses_id_fk" FOREIGN KEY ("usher_access_id") REFERENCES "public"."usher_accesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "guest_checkins_wedding_time_idx" ON "guest_checkins" USING btree ("wedding_id","checked_in_at");--> statement-breakpoint
CREATE UNIQUE INDEX "usher_accesses_token_hash_unique" ON "usher_accesses" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "usher_accesses_wedding_id_idx" ON "usher_accesses" USING btree ("wedding_id");--> statement-breakpoint
CREATE INDEX "usher_sessions_usher_access_id_idx" ON "usher_sessions" USING btree ("usher_access_id");--> statement-breakpoint
CREATE INDEX "usher_sessions_expires_at_idx" ON "usher_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "guests_checkin_code_unique" ON "guests" USING btree ("checkin_code");