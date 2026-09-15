ALTER TABLE "attempts" ADD COLUMN "score" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "attempts" ADD COLUMN "max_score" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "block_results" ADD COLUMN "total_score" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "block_results" ADD COLUMN "max_score" integer DEFAULT 20 NOT NULL;--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "score" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "max_score" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
UPDATE "submissions" SET "score" = CASE WHEN "is_correct" THEN 1 ELSE 0 END, "max_score" = 1;--> statement-breakpoint
UPDATE "block_results" SET "total_score" = "total_correct", "max_score" = 12;--> statement-breakpoint
UPDATE "attempts" SET "score" = "correct_count", "max_score" = "completed_blocks" * 12;
