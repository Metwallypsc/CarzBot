CREATE TABLE "chat_queries" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" varchar(64) NOT NULL,
	"question_text" text NOT NULL,
	"answer_type" varchar(20),
	"asked_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "chat_queries_asked_at_idx" ON "chat_queries" USING btree ("asked_at");--> statement-breakpoint
CREATE INDEX "chat_queries_session_idx" ON "chat_queries" USING btree ("session_id","asked_at");