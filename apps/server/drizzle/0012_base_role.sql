ALTER TABLE "roles" ADD COLUMN "base" boolean DEFAULT false NOT NULL;--> statement-breakpoint
INSERT INTO "roles" ("name", "color", "sort", "base") SELECT 'Kullanıcı', '#99AAB5', 100000, true WHERE NOT EXISTS (SELECT 1 FROM "roles" WHERE "base");--> statement-breakpoint
INSERT INTO "user_roles" ("user_id", "role_id", "by") SELECT u."id", r."id", NULL FROM "user" u CROSS JOIN "roles" r WHERE r."base" ON CONFLICT DO NOTHING;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "roles_one_base" ON "roles" ("base") WHERE "base";
