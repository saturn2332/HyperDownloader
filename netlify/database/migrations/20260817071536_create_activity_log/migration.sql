CREATE TABLE "activity_log" (
	"id" serial PRIMARY KEY,
	"action" text NOT NULL,
	"details" text DEFAULT '' NOT NULL,
	"success" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
