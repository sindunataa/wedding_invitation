CREATE TABLE "checkin_settings" (
	"wedding_id" uuid PRIMARY KEY NOT NULL,
	"souvenir_enabled" boolean DEFAULT false NOT NULL,
	"souvenir_auto" boolean DEFAULT true NOT NULL,
	"souvenir_stock" integer,
	"angpao_enabled" boolean DEFAULT false NOT NULL,
	"welcome_text" text,
	"screen_token_hash" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "checkin_settings_souvenir_stock_check" CHECK ("checkin_settings"."souvenir_stock" >= 0)
);
--> statement-breakpoint
ALTER TABLE "guest_checkins" ADD COLUMN "souvenir_qty" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "guest_checkins" ADD COLUMN "angpao_qty" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "guest_checkins" ADD COLUMN "gift_note" text;--> statement-breakpoint
ALTER TABLE "guest_checkins" ADD COLUMN "client_ref" uuid;--> statement-breakpoint
ALTER TABLE "checkin_settings" ADD CONSTRAINT "checkin_settings_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "checkin_settings_screen_token_hash_unique" ON "checkin_settings" USING btree ("screen_token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "guest_checkins_client_ref_unique" ON "guest_checkins" USING btree ("client_ref");--> statement-breakpoint
ALTER TABLE "guest_checkins" ADD CONSTRAINT "guest_checkins_souvenir_qty_check" CHECK ("guest_checkins"."souvenir_qty" BETWEEN 0 AND 50);--> statement-breakpoint
ALTER TABLE "guest_checkins" ADD CONSTRAINT "guest_checkins_angpao_qty_check" CHECK ("guest_checkins"."angpao_qty" BETWEEN 0 AND 50);