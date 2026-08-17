CREATE TYPE "public"."alternative_relationship" AS ENUM('oem_aftermarket', 'equivalent', 'cross_reference');--> statement-breakpoint
CREATE TYPE "public"."import_source" AS ENUM('excel', 'whatsapp_chat');--> statement-breakpoint
CREATE TYPE "public"."import_status" AS ENUM('processing', 'review', 'committed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."part_status" AS ENUM('active', 'draft', 'archived');--> statement-breakpoint
CREATE TYPE "public"."provider_type" AS ENUM('formal_center', 'freelance_mechanic');--> statement-breakpoint
CREATE TYPE "public"."review_queue_status" AS ENUM('pending', 'approved', 'edited_approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."review_queue_target" AS ENUM('part', 'supplier', 'supplier_part', 'service_provider');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('admin', 'staff', 'viewer');--> statement-breakpoint
CREATE TYPE "public"."stock_status" AS ENUM('in_stock', 'out_of_stock', 'unknown');--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"action" varchar(50) NOT NULL,
	"table_name" varchar(80) NOT NULL,
	"record_id" integer,
	"diff" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "car_makes" (
	"id" serial PRIMARY KEY NOT NULL,
	"name_ar" varchar(120) NOT NULL,
	"name_en" varchar(120),
	"slug" varchar(120) NOT NULL,
	CONSTRAINT "car_makes_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "car_models" (
	"id" serial PRIMARY KEY NOT NULL,
	"make_id" integer NOT NULL,
	"name_ar" varchar(120) NOT NULL,
	"name_en" varchar(120),
	"slug" varchar(120) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "extraction_review_queue" (
	"id" serial PRIMARY KEY NOT NULL,
	"batch_id" integer NOT NULL,
	"source_excerpt" text NOT NULL,
	"target_table" "review_queue_target" NOT NULL,
	"extracted_json" jsonb NOT NULL,
	"confidence" numeric(4, 3),
	"status" "review_queue_status" DEFAULT 'pending' NOT NULL,
	"reviewed_by" integer,
	"reviewed_at" timestamp,
	"committed_record_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_batches" (
	"id" serial PRIMARY KEY NOT NULL,
	"source_type" "import_source" NOT NULL,
	"source_filename" varchar(255),
	"uploaded_by" integer,
	"status" "import_status" DEFAULT 'processing' NOT NULL,
	"row_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "part_alternatives" (
	"id" serial PRIMARY KEY NOT NULL,
	"part_id" integer NOT NULL,
	"alternative_part_id" integer NOT NULL,
	"relationship_type" "alternative_relationship" NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "part_categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"parent_id" integer,
	"name_ar" varchar(120) NOT NULL,
	"name_en" varchar(120),
	"slug" varchar(120) NOT NULL,
	CONSTRAINT "part_categories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "part_compatibility" (
	"id" serial PRIMARY KEY NOT NULL,
	"part_id" integer NOT NULL,
	"make_id" integer NOT NULL,
	"model_id" integer,
	"year_from" integer,
	"year_to" integer
);
--> statement-breakpoint
CREATE TABLE "part_synonyms" (
	"id" serial PRIMARY KEY NOT NULL,
	"canonical_part_id" integer,
	"canonical_term" varchar(255) NOT NULL,
	"variant_term" varchar(255) NOT NULL,
	"lang" varchar(8) DEFAULT 'ar' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "parts" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" varchar(160) NOT NULL,
	"name_ar" varchar(255) NOT NULL,
	"name_en" varchar(255),
	"category_id" integer,
	"oem_number" varchar(120),
	"description" text,
	"status" "part_status" DEFAULT 'draft' NOT NULL,
	"search_vector" "tsvector",
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "parts_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "service_provider_specialties" (
	"id" serial PRIMARY KEY NOT NULL,
	"provider_id" integer NOT NULL,
	"category_id" integer,
	"specialty_text" varchar(255)
);
--> statement-breakpoint
CREATE TABLE "service_providers" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" varchar(160) NOT NULL,
	"name" varchar(255) NOT NULL,
	"type" "provider_type" NOT NULL,
	"phone" varchar(40),
	"whatsapp" varchar(40),
	"address" text,
	"area" varchar(120),
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "service_providers_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "supplier_parts" (
	"id" serial PRIMARY KEY NOT NULL,
	"supplier_id" integer NOT NULL,
	"part_id" integer NOT NULL,
	"price" numeric(12, 2),
	"currency" varchar(10) DEFAULT 'EGP' NOT NULL,
	"stock_status" "stock_status" DEFAULT 'unknown' NOT NULL,
	"last_updated" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "suppliers" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"phone" varchar(40),
	"whatsapp" varchar(40),
	"address" text,
	"area" varchar(120),
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" varchar(255) NOT NULL,
	"password_hash" text NOT NULL,
	"name" varchar(255) NOT NULL,
	"role" "role" DEFAULT 'admin' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "car_models" ADD CONSTRAINT "car_models_make_id_car_makes_id_fk" FOREIGN KEY ("make_id") REFERENCES "public"."car_makes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extraction_review_queue" ADD CONSTRAINT "extraction_review_queue_batch_id_import_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."import_batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extraction_review_queue" ADD CONSTRAINT "extraction_review_queue_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_batches" ADD CONSTRAINT "import_batches_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "part_alternatives" ADD CONSTRAINT "part_alternatives_part_id_parts_id_fk" FOREIGN KEY ("part_id") REFERENCES "public"."parts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "part_alternatives" ADD CONSTRAINT "part_alternatives_alternative_part_id_parts_id_fk" FOREIGN KEY ("alternative_part_id") REFERENCES "public"."parts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "part_categories" ADD CONSTRAINT "part_categories_parent_id_part_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."part_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "part_compatibility" ADD CONSTRAINT "part_compatibility_part_id_parts_id_fk" FOREIGN KEY ("part_id") REFERENCES "public"."parts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "part_compatibility" ADD CONSTRAINT "part_compatibility_make_id_car_makes_id_fk" FOREIGN KEY ("make_id") REFERENCES "public"."car_makes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "part_compatibility" ADD CONSTRAINT "part_compatibility_model_id_car_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."car_models"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "part_synonyms" ADD CONSTRAINT "part_synonyms_canonical_part_id_parts_id_fk" FOREIGN KEY ("canonical_part_id") REFERENCES "public"."parts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parts" ADD CONSTRAINT "parts_category_id_part_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."part_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_provider_specialties" ADD CONSTRAINT "service_provider_specialties_provider_id_service_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "public"."service_providers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_provider_specialties" ADD CONSTRAINT "service_provider_specialties_category_id_part_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."part_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_parts" ADD CONSTRAINT "supplier_parts_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_parts" ADD CONSTRAINT "supplier_parts_part_id_parts_id_fk" FOREIGN KEY ("part_id") REFERENCES "public"."parts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "car_models_make_slug_idx" ON "car_models" USING btree ("make_id","slug");--> statement-breakpoint
CREATE INDEX "extraction_review_queue_batch_idx" ON "extraction_review_queue" USING btree ("batch_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "part_alternatives_pair_idx" ON "part_alternatives" USING btree ("part_id","alternative_part_id");--> statement-breakpoint
CREATE INDEX "part_compatibility_make_model_idx" ON "part_compatibility" USING btree ("make_id","model_id");--> statement-breakpoint
CREATE INDEX "part_synonyms_variant_trgm_idx" ON "part_synonyms" USING gin ("variant_term" gin_trgm_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "part_synonyms_variant_idx" ON "part_synonyms" USING btree ("variant_term","canonical_part_id");--> statement-breakpoint
CREATE INDEX "parts_search_vector_idx" ON "parts" USING gin ("search_vector");--> statement-breakpoint
CREATE INDEX "parts_name_ar_trgm_idx" ON "parts" USING gin ("name_ar" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "parts_category_idx" ON "parts" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "service_provider_specialties_provider_idx" ON "service_provider_specialties" USING btree ("provider_id");--> statement-breakpoint
CREATE UNIQUE INDEX "supplier_parts_pair_idx" ON "supplier_parts" USING btree ("supplier_id","part_id");--> statement-breakpoint
CREATE INDEX "supplier_parts_part_idx" ON "supplier_parts" USING btree ("part_id");