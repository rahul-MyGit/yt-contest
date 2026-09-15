import { eq } from "drizzle-orm";
import { db } from "@/db";
import { attempts } from "@/db/schema";
import { requireOwnedAttempt } from "@/lib/api/authz";
import { expireAttemptIfNeeded } from "@/lib/contest/grading";
import { QUESTIONS_PER_BLOCK } from "@/lib/constants";
import { jsonError } from "@/lib/utils";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  const { attemptId } = await params;
  const result = await requireOwnedAttempt(attemptId);
  if (!result.ok) return result.response;

  const attempt = (await expireAttemptIfNeeded(attemptId)) ?? result.attempt;

  if (attempt.status === "COMPLETED" || attempt.status === "EXPIRED") {
    return Response.json({
      status: attempt.status,
      completedBlocks: attempt.completedBlocks
    });
  }

  const completedAt = new Date();
  await db
    .update(attempts)
    .set({
      status: "COMPLETED",
      completedAt,
      currentQuestionIndex: attempt.completedBlocks * QUESTIONS_PER_BLOCK,
      updatedAt: completedAt
    })
    .where(eq(attempts.id, attemptId));

  return Response.json({
    status: "COMPLETED",
    completedBlocks: attempt.completedBlocks
  });
}
