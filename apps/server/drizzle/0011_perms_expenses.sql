ALTER TABLE "roles" ADD COLUMN "perms" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
CREATE TABLE "expenses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"category" text DEFAULT 'other' NOT NULL,
	"amount" integer NOT NULL,
	"every" text DEFAULT 'month' NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date,
	"note" text,
	"by" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
