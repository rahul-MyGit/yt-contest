import { eq } from "drizzle-orm";
import { db } from "@/db";
import { attempts, blockResults } from "@/db/schema";
import { requireOwnedAttempt } from "@/lib/api/authz";
import { leaderboardScore } from "@/lib/contest/leaderboard";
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
  const contestAttempts = await db
    .select({
      attemptId: attempts.id,
      correctCount: attempts.correctCount,
      completedBlocks: attempts.completedBlocks,
      startedAt: attempts.startedAt,
      completedAt: attempts.completedAt
    })
    .from(attempts)
    .where(eq(attempts.contestId, result.attempt.contestId));
  const ranked = contestAttempts
    .map((attempt) => {
      const durationSeconds = secondsBetween(
        attempt.startedAt,
        attempt.completedAt ?? new Date()
      );
      return {
        attemptId: attempt.attemptId,
        score: leaderboardScore({
          correctCount: attempt.correctCount,
          completedBlocks: attempt.completedBlocks,
          durationSeconds,
          completedAt: attempt.completedAt
        })
      };
    })
    .sort((a, b) => b.score - a.score);
  const rank = ranked.findIndex((row) => row.attemptId === attemptId);
  return Response.json({
    attemptId,
    status: result.attempt.status,
    rank: rank >= 0 ? rank + 1 : null,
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
