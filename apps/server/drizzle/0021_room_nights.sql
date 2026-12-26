CREATE TABLE IF NOT EXISTS "room_nights" (
  "room_id" uuid PRIMARY KEY NOT NULL REFERENCES "rooms"("id") ON DELETE cascade,
  "title" text NOT NULL,
  "starts_at" timestamp NOT NULL,
  "created_by" text REFERENCES "user"("id") ON DELETE set null,
  "reminded_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "room_night_answers" (
  "room_id" uuid NOT NULL REFERENCES "room_nights"("room_id") ON DELETE cascade,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE cascade,
  "answer" text NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  PRIMARY KEY ("room_id", "user_id")
);
