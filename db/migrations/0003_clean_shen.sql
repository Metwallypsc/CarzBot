CREATE TABLE "chat_knowledge" (
	"id" serial PRIMARY KEY NOT NULL,
	"message_ref" integer NOT NULL,
	"category" varchar(100),
	"message_text" text NOT NULL,
	"message_date" timestamp,
	"search_vector" "tsvector"
);
--> statement-breakpoint
CREATE INDEX "chat_knowledge_search_vector_idx" ON "chat_knowledge" USING gin ("search_vector");--> statement-breakpoint
CREATE INDEX "chat_knowledge_text_trgm_idx" ON "chat_knowledge" USING gin ("message_text" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "chat_knowledge_category_idx" ON "chat_knowledge" USING btree ("category");