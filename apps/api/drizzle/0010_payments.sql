CREATE TYPE "public"."wedding_plan" AS ENUM('basic', 'premium', 'exclusive');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('pending', 'paid', 'expired', 'failed', 'refunded');--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"wedding_id" uuid,
	"user_id" uuid,
	"status" "order_status" DEFAULT 'pending' NOT NULL,
	"amount" integer NOT NULL,
	"items" jsonb NOT NULL,
	"provider" text DEFAULT 'midtrans' NOT NULL,
	"snap_token" text,
	"snap_redirect_url" text,
	"provider_transaction_id" text,
	"payment_type" text,
	"expires_at" timestamp with time zone NOT NULL,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orders_amount_check" CHECK ("orders"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "payment_notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_code" text NOT NULL,
	"provider" text DEFAULT 'midtrans' NOT NULL,
	"provider_status" text NOT NULL,
	"signature_ok" boolean NOT NULL,
	"payload" jsonb NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "weddings" ADD COLUMN "plan" "wedding_plan";--> statement-breakpoint
ALTER TABLE "weddings" ADD COLUMN "keep_forever" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "weddings" ADD COLUMN "extra_years" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "weddings" ADD COLUMN "identity_corrections_left" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "orders_code_unique" ON "orders" USING btree ("code");--> statement-breakpoint
CREATE INDEX "orders_wedding_id_idx" ON "orders" USING btree ("wedding_id");--> statement-breakpoint
CREATE INDEX "orders_user_id_idx" ON "orders" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_one_pending_per_wedding" ON "orders" USING btree ("wedding_id") WHERE "orders"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "payment_notifications_order_code_idx" ON "payment_notifications" USING btree ("order_code");--> statement-breakpoint
ALTER TABLE "weddings" ADD CONSTRAINT "weddings_extra_years_check" CHECK ("weddings"."extra_years" >= 0);--> statement-breakpoint
ALTER TABLE "weddings" ADD CONSTRAINT "weddings_identity_corrections_left_check" CHECK ("weddings"."identity_corrections_left" >= 0);--> statement-breakpoint
-- Invitations published before plans existed keep working: they get the biggest plan.
UPDATE "weddings" SET "plan" = 'exclusive' WHERE "status" = 'published';
