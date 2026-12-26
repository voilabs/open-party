CREATE TABLE IF NOT EXISTS "friendships" (
	"user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
	"friend_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "friendships_pk" PRIMARY KEY("user_id","friend_id")
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "friendships_friend_idx" ON "friendships" ("friend_id");
