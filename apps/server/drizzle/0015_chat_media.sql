ALTER TABLE "room_messages" ADD COLUMN "media" jsonb;--> statement-breakpoint
ALTER TABLE "room_messages" ADD COLUMN "deleted_at" timestamp;
