CREATE TYPE "public"."model_availability" AS ENUM('available', 'unavailable', 'upcoming');--> statement-breakpoint
CREATE TABLE "car_model_specs" (
	"id" serial PRIMARY KEY NOT NULL,
	"model_id" integer NOT NULL,
	"spec_key" varchar(120) NOT NULL,
	"spec_value" text NOT NULL,
	"evidence_refs" text
);
--> statement-breakpoint
ALTER TABLE "car_models" ADD COLUMN "body_type" varchar(120);--> statement-breakpoint
ALTER TABLE "car_models" ADD COLUMN "engine" varchar(255);--> statement-breakpoint
ALTER TABLE "car_models" ADD COLUMN "availability" "model_availability";--> statement-breakpoint
ALTER TABLE "car_models" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "car_models" ADD COLUMN "evidence_refs" text;--> statement-breakpoint
ALTER TABLE "car_model_specs" ADD CONSTRAINT "car_model_specs_model_id_car_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."car_models"("id") ON DELETE cascade ON UPDATE no action;