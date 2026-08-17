CREATE TYPE "public"."knowledge_request_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TABLE "knowledge_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"original_question" text NOT NULL,
	"user_suggestion" text NOT NULL,
	"status" "knowledge_request_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
