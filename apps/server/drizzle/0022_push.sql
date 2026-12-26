CREATE TABLE IF NOT EXISTS "push_subscriptions" (
  "endpoint" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE cascade,
  "session_id" text NOT NULL REFERENCES "session"("id") ON DELETE cascade,
  "p256dh" text NOT NULL,
  "auth" text NOT NULL,
  "lang" text DEFAULT 'en' NOT NULL,
  "rooms" boolean DEFAULT true NOT NULL,
  "nights" boolean DEFAULT true NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "push_subscriptions_user_idx" ON "push_subscriptions" ("user_id");
