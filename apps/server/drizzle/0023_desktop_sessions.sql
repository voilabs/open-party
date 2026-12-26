ALTER TABLE "desktop_devices" ADD COLUMN IF NOT EXISTS "session_id" text REFERENCES "session"("id") ON DELETE cascade;
