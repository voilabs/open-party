ALTER TABLE "browser_sessions" ADD COLUMN "owner_id" text;--> statement-breakpoint
ALTER TABLE "browser_sessions" ADD COLUMN "accounted_until" timestamp;--> statement-breakpoint
ALTER TABLE "browser_sessions" ADD CONSTRAINT "browser_sessions_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "browser_sessions_owner_idx" ON "browser_sessions" USING btree ("owner_id","status");--> statement-breakpoint
UPDATE "browser_sessions" b SET "owner_id" = r."owner_id" FROM "rooms" r WHERE r."id" = b."room_id" AND b."owner_id" IS NULL;--> statement-breakpoint
ALTER TABLE "user_plans" ADD COLUMN "past_due_since" timestamp;--> statement-breakpoint
UPDATE "user_plans" SET "past_due_since" = now() WHERE "status" = 'past_due';--> statement-breakpoint
CREATE TABLE "usage_periods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"starts_at" timestamp NOT NULL,
	"ends_at" timestamp NOT NULL,
	"allowance_seconds" integer NOT NULL,
	"used_seconds" integer DEFAULT 0 NOT NULL,
	"warned" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "usage_periods" ADD CONSTRAINT "usage_periods_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "usage_periods_user_start_idx" ON "usage_periods" USING btree ("user_id","starts_at");--> statement-breakpoint
CREATE TABLE "billing_events" (
	"event_id" text PRIMARY KEY NOT NULL,
	"type" text,
	"payload" jsonb NOT NULL,
	"received_at" timestamp DEFAULT now() NOT NULL,
	"processed_at" timestamp,
	"error" text
);
