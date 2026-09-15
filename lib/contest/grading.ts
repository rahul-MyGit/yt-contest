import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { attempts, blockResults, submissions } from "@/db/schema";
import { getBlockQuestions } from "@/data/questions";
import { BLOCK_COUNT, QUESTIONS_PER_BLOCK } from "@/lib/constants";
import { gradeSubjectiveWithOpenRouter } from "@/lib/contest/openrouter";

export async function evaluateSubmittedBlock(input: {
  attemptId: string;
  blockNumber: number;
  answers: Array<{ questionId: string; answer: string; submittedAt?: string }>;
  finalStatus?: "ANSWERING" | "COMPLETED" | "EXPIRED";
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
    const submittedBlocks = await readSubmittedBlocks(input.attemptId);
    const nextBlock = nextUnsubmittedBlock(submittedBlocks);
    return {
      alreadyCommitted: true,
      blockResult: existing[0],
      submittedBlocks,
      nextBlock,
      nextStatus: input.finalStatus ?? (nextBlock ? "ANSWERING" : "COMPLETED"),
      nextQuestionIndex: nextBlock ? (nextBlock - 1) * QUESTIONS_PER_BLOCK : 60
    };
  }

  const submittedBefore = await readSubmittedBlocks(input.attemptId);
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
  let totalScore = 0;
  let maxScore = 0;
  const submissionRows = blockQuestions.map((question) => {
    const savedAnswer = answerMap.get(question.id);
    const answer = savedAnswer?.answer;
    const submittedAt = savedAnswer?.submittedAt
      ? new Date(savedAnswer.submittedAt)
      : evaluatedAt;
    const subjectiveResult = subjectiveById.get(question.id);
    const questionMaxScore = question.maxScore;
    const score =
      question.type === "MCQ"
        ? answer === question.correctOptionId
          ? 1
          : 0
        : (subjectiveResult?.score ?? 0);
    const isCorrect =
      question.type === "MCQ"
        ? answer === question.correctOptionId
        : score === questionMaxScore;
    totalScore += score;
    maxScore += questionMaxScore;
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
      score,
      maxScore: questionMaxScore,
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
  const submittedBlocks = [...submittedBefore, input.blockNumber].sort(
    (a, b) => a - b
  );
  const submittedCount = submittedBlocks.length;
  const nextBlock = nextUnsubmittedBlock(submittedBlocks);
  const contestComplete = submittedCount === BLOCK_COUNT;
  const finalStatus =
    input.finalStatus ?? (contestComplete ? "COMPLETED" : "ANSWERING");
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
        totalScore,
        maxScore,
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
        score: attempt.score + totalScore,
        maxScore: attempt.maxScore + maxScore,
        completedBlocks: submittedCount,
        currentQuestionIndex: contestComplete
          ? 60
          : ((nextBlock ?? 1) - 1) * QUESTIONS_PER_BLOCK,
        status: finalStatus,
        completedAt:
          finalStatus === "COMPLETED" || finalStatus === "EXPIRED"
            ? evaluatedAt
            : null,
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
    nextStatus: finalStatus,
    nextQuestionIndex: contestComplete
      ? 60
      : ((nextBlock ?? 1) - 1) * QUESTIONS_PER_BLOCK
  };
}

export async function expireAttemptIfNeeded(attemptId: string) {
  const [attempt] = await db
    .select()
    .from(attempts)
    .where(eq(attempts.id, attemptId))
    .limit(1);
  if (!attempt) return null;
  if (attempt.status !== "ANSWERING") return attempt;
  if (Date.now() <= attempt.expiresAt.getTime()) return attempt;

  const completedAt = new Date();
  const [expired] = await db
    .update(attempts)
    .set({
      status: "EXPIRED",
      completedAt,
      updatedAt: completedAt
    })
    .where(eq(attempts.id, attemptId))
    .returning();
  return expired ?? attempt;
}

async function readSubmittedBlocks(attemptId: string) {
  const submitted = await db
    .select({ blockNumber: blockResults.blockNumber })
    .from(blockResults)
    .where(eq(blockResults.attemptId, attemptId));
  return submitted.map((row) => row.blockNumber).sort((a, b) => a - b);
}

function nextUnsubmittedBlock(submittedBlocks: number[]) {
  return (
    Array.from({ length: BLOCK_COUNT }, (_, index) => index + 1).find(
      (block) => !submittedBlocks.includes(block)
    ) ?? null
  );
}
