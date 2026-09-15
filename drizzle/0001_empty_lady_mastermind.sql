ALTER TABLE "submissions" DROP CONSTRAINT "submissions_question_id_questions_id_fk";
--> statement-breakpoint
ALTER TABLE "questions" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "questions" CASCADE;--> statement-breakpoint
DROP TYPE "public"."question_category";--> statement-breakpoint
DROP TYPE "public"."question_type";
