CREATE TABLE "wedding_wishes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"wedding_id" uuid NOT NULL,
	"guest_name" text NOT NULL,
	"message" text DEFAULT '' NOT NULL,
	"media_kind" text DEFAULT 'none' NOT NULL,
	"media_key" text,
	"media_mime" text,
	"media_size" integer,
	"media_duration_ms" integer,
	"hidden" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "wedding_wishes" ADD CONSTRAINT "wedding_wishes_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "wedding_wishes_wedding_created_idx" ON "wedding_wishes" USING btree ("wedding_id","created_at");