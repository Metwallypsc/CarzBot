CREATE TYPE "public"."alternative_confidence" AS ENUM('confirmed', 'semi_stable', 'disputed', 'preliminary', 'recommendation', 'under_research');--> statement-breakpoint
ALTER TABLE "part_alternatives" ADD COLUMN "confidence" "alternative_confidence";--> statement-breakpoint
ALTER TABLE "part_alternatives" ADD COLUMN "evidence_refs" text;