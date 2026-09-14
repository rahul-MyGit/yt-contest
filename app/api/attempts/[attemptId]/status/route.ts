import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { blockResults } from "@/db/schema";
import { getQuestionByIndex, publicQuestion } from "@/data/questions";
import { requireOwnedAttempt } from "@/lib/api/authz";
import { readAttemptState } from "@/lib/contest/redis-state";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  const { attemptId } = await params;
  const result = await requireOwnedAttempt(attemptId);
  if (!result.ok) return result.response;
  const state = await readAttemptState(attemptId);
  const status = state?.status ?? result.attempt.status;
  if (status === "GRADING") {
    return Response.json({
      status: "GRADING",
      blockNumber: state?.currentBlock ?? result.attempt.completedBlocks + 1
    });
  }
  const completedBlock = result.attempt.completedBlocks;
  const latest = completedBlock
    ? (
        await db
          .select()
          .from(blockResults)
          .where(
            and(
              eq(blockResults.attemptId, attemptId),
              eq(blockResults.blockNumber, completedBlock)
            )
          )
          .limit(1)
      )[0]
    : null;
  const question = getQuestionByIndex(
    state?.currentQuestionIndex ?? result.attempt.currentQuestionIndex
  );
  return Response.json({
    status,
    completedBlock,
    blockResult: latest
      ? { correct: latest.totalCorrect, wrong: latest.totalWrong }
      : null,
    nextQuestion: question ? publicQuestion(question) : null
  });
}
