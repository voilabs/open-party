ALTER TABLE "room_messages" ADD COLUMN "cid" text;--> statement-breakpoint
CREATE UNIQUE INDEX "room_messages_cid_idx" ON "room_messages" USING btree ("room_id","user_id","cid");