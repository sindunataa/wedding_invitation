CREATE TYPE "public"."partner_role" AS ENUM('groom', 'bride');--> statement-breakpoint
CREATE TYPE "public"."wedding_status" AS ENUM('draft', 'published');--> statement-breakpoint
CREATE TABLE "wedding_couples" (
	"wedding_id" uuid NOT NULL,
	"role" "partner_role" NOT NULL,
	"full_name" text,
	"nickname" text NOT NULL,
	"father_name" text,
	"mother_name" text,
	"child_order" text,
	"instagram" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wedding_couples_wedding_id_role_pk" PRIMARY KEY("wedding_id","role")
);
--> statement-breakpoint
CREATE TABLE "wedding_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wedding_id" uuid NOT NULL,
	"sort_order" integer NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"date" date NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time,
	"venue_name" text NOT NULL,
	"address" text,
	"maps_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "weddings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"status" "wedding_status" DEFAULT 'draft' NOT NULL,
	"timezone" text DEFAULT 'Asia/Jakarta' NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "wedding_couples" ADD CONSTRAINT "wedding_couples_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wedding_events" ADD CONSTRAINT "wedding_events_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weddings" ADD CONSTRAINT "weddings_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "wedding_events_wedding_id_sort_idx" ON "wedding_events" USING btree ("wedding_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "weddings_slug_unique" ON "weddings" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "weddings_owner_id_idx" ON "weddings" USING btree ("owner_id");