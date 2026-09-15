import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { attempts, blockResults, submissions, users } from "@/db/schema";
import { getBlockQuestions } from "@/data/questions";
import { BLOCK_COUNT, QUESTIONS_PER_BLOCK } from "@/lib/constants";
import { redis } from "@/lib/redis";
import { keys } from "@/lib/contest/redis-keys";
import { gradeSubjectiveWithOpenRouter } from "@/lib/contest/openrouter";
import { updateLeaderboard } from "@/lib/contest/leaderboard";
import { nextIndexAfterCompletedBlock } from "@/lib/contest/rules";

export async function evaluateBlock(input: {
  attemptId: string;
  blockNumber: number;
}) {
  const [attempt] = await db
    .select()
    .from(attempts)
    .where(eq(attempts.id, input.attemptId))
    .limit(1);
  if (!attempt) throw new Error("Attempt not found.");

  const existing = await db
    .select()
    .from(blockResults)
    .where(
      and(
        eq(blockResults.attemptId, input.attemptId),
        eq(blockResults.blockNumber, input.blockNumber)
      )
    )
    .limit(1);
  if (existing.length > 0) {
    await synchronizeRedisAfterCommit(input.attemptId, input.blockNumber);
    return { alreadyCommitted: true };
  }

  await redis.set(
    keys.blockStatus(input.attemptId, input.blockNumber),
    "PROCESSING"
  );
  const blockQuestions = getBlockQuestions(input.blockNumber);
  const answerMap =
    (await redis.hgetall<Record<string, string>>(
      keys.answers(input.attemptId, input.blockNumber)
    )) ?? {};
  const timestampMap =
    (await redis.hgetall<Record<string, string>>(
      keys.timestamps(input.attemptId, input.blockNumber)
    )) ?? {};
  const subjectiveQuestions = blockQuestions.filter(
    (question) => question.type === "SUBJECTIVE"
  );
  const subjectiveResults = await gradeSubjectiveWithOpenRouter({
    questions: subjectiveQuestions,
    answers: subjectiveQuestions.map((question) => ({
      questionId: question.id,
      answer: answerMap[question.id] ?? ""
    }))
  });
  const subjectiveById = new Map(
    subjectiveResults.map((result) => [result.questionId, result])
  );
  const evaluatedAt = new Date();
  let mcqCorrect = 0;
  let mcqWrong = 0;
  let subjectiveCorrect = 0;
  let subjectiveWrong = 0;
  const submissionRows = blockQuestions.map((question) => {
    const answer = answerMap[question.id];
    const submittedAt = timestampMap[question.id]
      ? new Date(timestampMap[question.id])
      : evaluatedAt;
    const subjectiveResult = subjectiveById.get(question.id);
    const isCorrect =
      question.type === "MCQ"
        ? answer === question.correctOptionId
        : Boolean(subjectiveResult?.isCorrect);
    if (question.type === "MCQ") {
      if (isCorrect) mcqCorrect += 1;
      else mcqWrong += 1;
    } else if (isCorrect) {
      subjectiveCorrect += 1;
    } else {
      subjectiveWrong += 1;
    }
    return {
      userId: attempt.userId,
      attemptId: attempt.id,
      contestId: attempt.contestId,
      questionId: question.id,
      blockNumber: input.blockNumber,
      selectedOptionId: question.type === "MCQ" ? (answer ?? null) : null,
      answerText: question.type === "SUBJECTIVE" ? (answer ?? "") : null,
      isCorrect,
      gradingStatus: isCorrect ? "CORRECT" : "WRONG",
      gradingFeedback:
        question.type === "SUBJECTIVE"
          ? (subjectiveResult?.feedback ?? "No answer submitted.")
          : question.explanation,
      submittedAt,
      evaluatedAt
    } as const;
  });
  const totalCorrect = mcqCorrect + subjectiveCorrect;
  const totalWrong = mcqWrong + subjectiveWrong;

  await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(blockResults)
      .values({
        attemptId: input.attemptId,
        blockNumber: input.blockNumber,
        mcqCorrect,
        mcqWrong,
        subjectiveCorrect,
        subjectiveWrong,
        totalCorrect,
        totalWrong,
        evaluatedAt
      })
      .onConflictDoNothing()
      .returning();
    if (inserted.length === 0) return;
    await tx.insert(submissions).values(submissionRows).onConflictDoNothing();
    const completed = input.blockNumber;
    const finalBlock = input.blockNumber === 5;
    await tx
      .update(attempts)
      .set({
        correctCount: attempt.correctCount + totalCorrect,
        wrongCount: attempt.wrongCount + totalWrong,
        completedBlocks: completed,
        currentQuestionIndex: finalBlock
          ? 60
          : nextIndexAfterCompletedBlock(input.blockNumber),
        status: finalBlock ? "COMPLETED" : "ANSWERING",
        completedAt: finalBlock ? evaluatedAt : null,
        updatedAt: evaluatedAt
      })
      .where(eq(attempts.id, input.attemptId));
  });

  await synchronizeRedisAfterCommit(input.attemptId, input.blockNumber);
  return { alreadyCommitted: false };
}

export async function evaluateSubmittedBlock(input: {
  attemptId: string;
  blockNumber: number;
  answers: Array<{ questionId: string; answer: string; submittedAt?: string }>;
}) {
  const [attempt] = await db
    .select()
    .from(attempts)
    .where(eq(attempts.id, input.attemptId))
    .limit(1);
  if (!attempt) throw new Error("Attempt not found.");

  const existing = await db
    .select()
    .from(blockResults)
    .where(
      and(
        eq(blockResults.attemptId, input.attemptId),
        eq(blockResults.blockNumber, input.blockNumber)
      )
    )
    .limit(1);
  if (existing.length > 0) {
    const submitted = await db
      .select({ blockNumber: blockResults.blockNumber })
      .from(blockResults)
      .where(eq(blockResults.attemptId, input.attemptId));
    const submittedBlocks = submitted
      .map((row) => row.blockNumber)
      .sort((a, b) => a - b);
    const nextBlock =
      Array.from({ length: BLOCK_COUNT }, (_, index) => index + 1).find(
        (block) => !submittedBlocks.includes(block)
      ) ?? null;
    return {
      alreadyCommitted: true,
      blockResult: existing[0],
      submittedBlocks,
      nextBlock,
      nextStatus: nextBlock ? "ANSWERING" : "COMPLETED",
      nextQuestionIndex: nextBlock ? (nextBlock - 1) * QUESTIONS_PER_BLOCK : 60
    };
  }
  const submittedBefore = await db
    .select({ blockNumber: blockResults.blockNumber })
    .from(blockResults)
    .where(eq(blockResults.attemptId, input.attemptId));

  const blockQuestions = getBlockQuestions(input.blockNumber);
  const blockQuestionIds = new Set(
    blockQuestions.map((question) => question.id)
  );
  const answerMap = new Map(
    input.answers
      .filter((answer) => blockQuestionIds.has(answer.questionId))
      .map((answer) => [answer.questionId, answer])
  );
  const subjectiveQuestions = blockQuestions.filter(
    (question) => question.type === "SUBJECTIVE"
  );
  const subjectiveResults = await gradeSubjectiveWithOpenRouter({
    questions: subjectiveQuestions,
    answers: subjectiveQuestions.map((question) => ({
      questionId: question.id,
      answer: answerMap.get(question.id)?.answer ?? ""
    }))
  });
  const subjectiveById = new Map(
    subjectiveResults.map((result) => [result.questionId, result])
  );
  const evaluatedAt = new Date();
  let mcqCorrect = 0;
  let mcqWrong = 0;
  let subjectiveCorrect = 0;
  let subjectiveWrong = 0;
  const submissionRows = blockQuestions.map((question) => {
    const savedAnswer = answerMap.get(question.id);
    const answer = savedAnswer?.answer;
    const submittedAt = savedAnswer?.submittedAt
      ? new Date(savedAnswer.submittedAt)
      : evaluatedAt;
    const subjectiveResult = subjectiveById.get(question.id);
    const isCorrect =
      question.type === "MCQ"
        ? answer === question.correctOptionId
        : Boolean(subjectiveResult?.isCorrect);
    if (question.type === "MCQ") {
      if (isCorrect) mcqCorrect += 1;
      else mcqWrong += 1;
    } else if (isCorrect) {
      subjectiveCorrect += 1;
    } else {
      subjectiveWrong += 1;
    }
    return {
      userId: attempt.userId,
      attemptId: attempt.id,
      contestId: attempt.contestId,
      questionId: question.id,
      blockNumber: input.blockNumber,
      selectedOptionId: question.type === "MCQ" ? (answer ?? null) : null,
      answerText: question.type === "SUBJECTIVE" ? (answer ?? "") : null,
      isCorrect,
      gradingStatus: isCorrect ? "CORRECT" : "WRONG",
      gradingFeedback:
        question.type === "SUBJECTIVE"
          ? (subjectiveResult?.feedback ?? "No answer submitted.")
          : question.explanation,
      submittedAt,
      evaluatedAt
    } as const;
  });
  const totalCorrect = mcqCorrect + subjectiveCorrect;
  const totalWrong = mcqWrong + subjectiveWrong;
  const submittedBlocks = [
    ...submittedBefore.map((row) => row.blockNumber),
    input.blockNumber
  ].sort((a, b) => a - b);
  const submittedCount = submittedBlocks.length;
  const nextBlock =
    Array.from({ length: BLOCK_COUNT }, (_, index) => index + 1).find(
      (block) => !submittedBlocks.includes(block)
    ) ?? null;
  const finalBlock = submittedCount === BLOCK_COUNT;
  const [insertedBlock] = await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(blockResults)
      .values({
        attemptId: input.attemptId,
        blockNumber: input.blockNumber,
        mcqCorrect,
        mcqWrong,
        subjectiveCorrect,
        subjectiveWrong,
        totalCorrect,
        totalWrong,
        evaluatedAt
      })
      .onConflictDoNothing()
      .returning();
    if (inserted.length === 0) return inserted;
    await tx.insert(submissions).values(submissionRows).onConflictDoNothing();
    await tx
      .update(attempts)
      .set({
        correctCount: attempt.correctCount + totalCorrect,
        wrongCount: attempt.wrongCount + totalWrong,
        completedBlocks: submittedCount,
        currentQuestionIndex: finalBlock
          ? 60
          : ((nextBlock ?? 1) - 1) * QUESTIONS_PER_BLOCK,
        status: finalBlock ? "COMPLETED" : "ANSWERING",
        completedAt: finalBlock ? evaluatedAt : null,
        updatedAt: evaluatedAt
      })
      .where(eq(attempts.id, input.attemptId));
    return inserted;
  });

  return {
    alreadyCommitted: false,
    blockResult: insertedBlock,
    submittedBlocks,
    nextBlock,
    nextStatus: finalBlock ? "COMPLETED" : "ANSWERING",
    nextQuestionIndex: finalBlock
      ? 60
      : ((nextBlock ?? 1) - 1) * QUESTIONS_PER_BLOCK
  };
}

export async function synchronizeRedisAfterCommit(
  attemptId: string,
  blockNumber: number
) {
  const [attempt] = await db
    .select({
      id: attempts.id,
      contestId: attempts.contestId,
      userId: attempts.userId,
      startedAt: attempts.startedAt,
      expiresAt: attempts.expiresAt,
      completedAt: attempts.completedAt,
      status: attempts.status,
      currentQuestionIndex: attempts.currentQuestionIndex,
      completedBlocks: attempts.completedBlocks,
      correctCount: attempts.correctCount,
      wrongCount: attempts.wrongCount,
      username: users.username
    })
    .from(attempts)
    .innerJoin(users, eq(users.id, attempts.userId))
    .where(eq(attempts.id, attemptId))
    .limit(1);
  if (!attempt) throw new Error("Attempt not found after commit.");
  await redis.hset(keys.state(attemptId), {
    currentQuestionIndex: attempt.currentQuestionIndex,
    currentBlock: Math.min(
      5,
      Math.floor(attempt.currentQuestionIndex / 12) + 1
    ),
    completedBlocks: attempt.completedBlocks,
    status: attempt.status,
    startedAt: attempt.startedAt.toISOString(),
    expiresAt: attempt.expiresAt.toISOString()
  });
  await redis.set(keys.blockStatus(attemptId, blockNumber), "COMPLETED");
  await updateLeaderboard({
    contestId: attempt.contestId,
    attemptId,
    username: attempt.username ?? "anonymous",
    correctCount: attempt.correctCount,
    wrongCount: attempt.wrongCount,
    completedBlocks: attempt.completedBlocks,
    startedAt: attempt.startedAt,
    completedAt: attempt.completedAt,
    status: attempt.status
  });
}

export async function finalizeExpiredAttempt(attemptId: string) {
  const [attempt] = await db
    .select()
    .from(attempts)
    .where(eq(attempts.id, attemptId))
    .limit(1);
  if (!attempt) throw new Error("Attempt not found.");
  if (attempt.status === "COMPLETED" || attempt.status === "EXPIRED") {
    await synchronizeRedisAfterCommit(
      attemptId,
      Math.max(1, attempt.completedBlocks)
    );
    return;
  }
  const currentBlock = Math.min(
    5,
    Math.floor(attempt.currentQuestionIndex / 12) + 1
  );
  for (
    let block = attempt.completedBlocks + 1;
    block <= currentBlock;
    block += 1
  ) {
    await evaluateBlock({ attemptId, blockNumber: block });
  }
  const [fresh] = await db
    .select()
    .from(attempts)
    .where(eq(attempts.id, attemptId))
    .limit(1);
  if (!fresh) return;
  await db
    .update(attempts)
    .set({
      status: "EXPIRED",
      completedAt: fresh.completedAt ?? fresh.expiresAt,
      updatedAt: new Date()
    })
    .where(eq(attempts.id, attemptId));
  await synchronizeRedisAfterCommit(attemptId, Math.max(1, currentBlock));
}
