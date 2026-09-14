import { eq } from "drizzle-orm";
import { db } from "@/db";
import { blockResults } from "@/db/schema";
import { requireOwnedAttempt } from "@/lib/api/authz";
import { secondsBetween } from "@/lib/utils";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  const { attemptId } = await params;
  const result = await requireOwnedAttempt(attemptId);
  if (!result.ok) return result.response;
  const blocks = await db
    .select()
    .from(blockResults)
    .where(eq(blockResults.attemptId, attemptId));
  return Response.json({
    attemptId,
    status: result.attempt.status,
    correctCount: result.attempt.correctCount,
    wrongCount: result.attempt.wrongCount,
    completedBlocks: result.attempt.completedBlocks,
    durationSeconds: secondsBetween(
      result.attempt.startedAt,
      result.attempt.completedAt ?? new Date()
    ),
    blocks: blocks.map((block) => ({
      blockNumber: block.blockNumber,
      correct: block.totalCorrect,
      wrong: block.totalWrong
    }))
  });
}
