ALTER TABLE "user_preferences" ADD COLUMN "default_volume" integer DEFAULT 100 NOT NULL;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "start_muted" boolean DEFAULT false NOT NULL;