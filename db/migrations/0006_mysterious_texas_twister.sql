CREATE TABLE "chat_qa" (
	"id" serial PRIMARY KEY NOT NULL,
	"question_ref" integer,
	"category" varchar(120),
	"question_text" text NOT NULL,
	"answer_text" text NOT NULL,
	"asked_at" timestamp,
	"is_useful" boolean DEFAULT false NOT NULL,
	"search_vector" "tsvector"
);
--> statement-breakpoint
CREATE TABLE "curated_recommendations" (
	"id" serial PRIMARY KEY NOT NULL,
	"need" text NOT NULL,
	"recommendation" text NOT NULL,
	"details" text,
	"message_ref" integer,
	"search_vector" "tsvector"
);
--> statement-breakpoint
CREATE INDEX "chat_qa_search_vector_idx" ON "chat_qa" USING gin ("search_vector");--> statement-breakpoint
CREATE INDEX "chat_qa_question_trgm_idx" ON "chat_qa" USING gin ("question_text" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "chat_qa_useful_idx" ON "chat_qa" USING btree ("is_useful");--> statement-breakpoint
CREATE INDEX "curated_recommendations_search_vector_idx" ON "curated_recommendations" USING gin ("search_vector");--> statement-breakpoint
CREATE INDEX "curated_recommendations_need_trgm_idx" ON "curated_recommendations" USING gin ("need" gin_trgm_ops);