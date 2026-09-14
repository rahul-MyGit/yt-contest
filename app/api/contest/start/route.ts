import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { attempts, users } from "@/db/schema";
import { getQuestionByIndex, publicQuestion } from "@/data/questions";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/api/authz";
import { jsonError } from "@/lib/utils";
import {
  initializeAttemptState,
  readAttemptState
} from "@/lib/contest/redis-state";
import { updateLeaderboard } from "@/lib/contest/leaderboard";
import { resolveAttemptPresentation } from "@/lib/contest/pure";

export async function POST() {
  const authResult = await requireUser();
  if (!authResult.ok) return authResult.response;
  const [profile] = await db
    .select({ username: users.username })
    .from(users)
    .where(eq(users.id, authResult.user.id))
    .limit(1);
  if (!profile?.username)
    return jsonError("Username is required.", 428, "USERNAME_REQUIRED");

  const now = new Date();
  const startedAt = now;
  const expiresAt = new Date(
    startedAt.getTime() + env.CONTEST_DURATION_MINUTES * 60 * 1000
  );
  const inserted = await db
    .insert(attempts)
    .values({
      userId: authResult.user.id,
      contestId: env.CONTEST_ID,
      startedAt,
      expiresAt
    })
    .onConflictDoNothing()
    .returning();
  const attempt =
    inserted[0] ??
    (
      await db
        .select()
        .from(attempts)
        .where(
          and(
            eq(attempts.userId, authResult.user.id),
            eq(attempts.contestId, env.CONTEST_ID)
          )
        )
        .limit(1)
    )[0];
  if (!attempt)
    return jsonError("Unable to create attempt.", 500, "ATTEMPT_CREATE_FAILED");

  const existingState = await readAttemptState(attempt.id);
  if (!existingState) {
    await initializeAttemptState(attempt.id, {
      currentQuestionIndex: attempt.currentQuestionIndex,
      currentBlock: Math.floor(attempt.currentQuestionIndex / 12) + 1,
      completedBlocks: attempt.completedBlocks,
      status: attempt.status,
      startedAt: attempt.startedAt.toISOString(),
      expiresAt: attempt.expiresAt.toISOString()
    });
  }
  const presentation = resolveAttemptPresentation({
    dbCurrentQuestionIndex: attempt.currentQuestionIndex,
    dbStatus: attempt.status,
    liveState: existingState
      ? {
          currentQuestionIndex: existingState.currentQuestionIndex,
          status: existingState.status
        }
      : null
  });
  await updateLeaderboard({
    contestId: attempt.contestId,
    attemptId: attempt.id,
    username: profile.username,
    correctCount: attempt.correctCount,
    wrongCount: attempt.wrongCount,
    completedBlocks: attempt.completedBlocks,
    startedAt: attempt.startedAt,
    completedAt: attempt.completedAt,
    status: attempt.status
  });
  const question = getQuestionByIndex(presentation.currentQuestionIndex);
  return Response.json({
    attemptId: attempt.id,
    status: presentation.status,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    currentQuestion: question ? publicQuestion(question) : null
  });
}
