import { eq } from "drizzle-orm";
import { db } from "@/db";
import { attempts } from "@/db/schema";
import { requireOwnedAttempt } from "@/lib/api/authz";
import { QUESTIONS_PER_BLOCK } from "@/lib/constants";
import { jsonError } from "@/lib/utils";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  const { attemptId } = await params;
  const result = await requireOwnedAttempt(attemptId);
  if (!result.ok) return result.response;

  if (result.attempt.status === "COMPLETED") {
    return Response.json({
      status: "COMPLETED",
      completedBlocks: result.attempt.completedBlocks
    });
  }
  if (result.attempt.status === "EXPIRED") {
    return jsonError("Contest time has expired.", 409, "EXPIRED");
  }

  const completedAt = new Date();
  await db
    .update(attempts)
    .set({
      status: "COMPLETED",
      completedAt,
      currentQuestionIndex:
        result.attempt.completedBlocks * QUESTIONS_PER_BLOCK,
      updatedAt: completedAt
    })
    .where(eq(attempts.id, attemptId));

  return Response.json({
    status: "COMPLETED",
    completedBlocks: result.attempt.completedBlocks
  });
}
