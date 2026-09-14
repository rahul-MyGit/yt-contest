import {
  CATEGORY_LABELS,
  CONTEST_RULES,
  TOTAL_QUESTIONS
} from "@/lib/constants";
import { env } from "@/lib/env";

export async function GET() {
  return Response.json({
    contestId: env.CONTEST_ID,
    title: "S30 Technical Contest",
    durationMinutes: env.CONTEST_DURATION_MINUTES,
    totalQuestions: TOTAL_QUESTIONS,
    categories: Object.values(CATEGORY_LABELS),
    rules: CONTEST_RULES
  });
}
