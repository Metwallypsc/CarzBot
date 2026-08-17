ALTER TABLE "car_model_specs" ADD COLUMN "section" varchar(120);--> statement-breakpoint
ALTER TABLE "car_model_specs" ADD COLUMN "spec_key_en" varchar(120);--> statement-breakpoint
ALTER TABLE "car_model_specs" ADD COLUMN "source" varchar(120);--> statement-breakpoint
ALTER TABLE "car_models" ADD COLUMN "source_url" text;