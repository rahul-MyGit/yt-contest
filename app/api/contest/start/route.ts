import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { attempts, blockResults, users } from "@/db/schema";
import { getBlockQuestions, publicQuestion } from "@/data/questions";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/api/authz";
import { expireAttemptIfNeeded } from "@/lib/contest/grading";
import { jsonError } from "@/lib/utils";
import { BLOCK_COUNT } from "@/lib/constants";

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
  const freshAttempt =
    inserted.length > 0
      ? attempt
      : ((await expireAttemptIfNeeded(attempt.id)) ?? attempt);

  const submittedRows = await db
    .select({ blockNumber: blockResults.blockNumber })
    .from(blockResults)
    .where(eq(blockResults.attemptId, freshAttempt.id));
  const submittedBlocks = submittedRows.map((row) => row.blockNumber);
  const currentBlock =
    freshAttempt.status === "COMPLETED" || freshAttempt.status === "EXPIRED"
      ? null
      : (Array.from({ length: BLOCK_COUNT }, (_, index) => index + 1).find(
          (block) => !submittedBlocks.includes(block)
        ) ?? null);
  const sections = Array.from({ length: BLOCK_COUNT }, (_, index) => {
    const blockNumber = index + 1;
    return {
      blockNumber,
      questions: getBlockQuestions(blockNumber).map(publicQuestion)
    };
  });
  return Response.json({
    attemptId: freshAttempt.id,
    status: freshAttempt.status,
    startedAt: freshAttempt.startedAt,
    expiresAt: freshAttempt.expiresAt,
    completedBlocks: freshAttempt.completedBlocks,
    submittedBlocks,
    currentBlock,
    sections
  });
}
