import { z } from "zod";
import {
  blockForQuestionIndex,
  nextIndexAfterCompletedBlock
} from "@/lib/contest/rules";
import { leaderboardScore } from "@/lib/contest/leaderboard";
import { openRouterResultSchema } from "@/lib/contest/openrouter";

export function enforceDeadline(startedAt: Date, expiresAt: Date, now: Date) {
  const expected = startedAt.getTime() + 90 * 60 * 1000;
  return {
    validDeadline: expiresAt.getTime() === expected,
    expired: now.getTime() > expiresAt.getTime()
  };
}

export function duplicateAnswerDecision(
  existing: string | null,
  incoming: string
) {
  if (existing === null) return "ACCEPT" as const;
  if (existing === incoming) return "ALREADY_ACCEPTED" as const;
  return "ANSWER_LOCKED" as const;
}

export function transitionAfterAcceptedAnswer(currentQuestionIndex: number) {
  const blockNumber = blockForQuestionIndex(currentQuestionIndex);
  const blockEnds = (currentQuestionIndex + 1) % 12 === 0;
  return {
    blockNumber,
    status: blockEnds ? "GRADING" : "ANSWERING",
    nextQuestionIndex: blockEnds
      ? currentQuestionIndex
      : currentQuestionIndex + 1
  };
}

export function transitionAfterBlockCommit(blockNumber: number) {
  const finalBlock = blockNumber === 5;
  return {
    status: finalBlock ? "COMPLETED" : "ANSWERING",
    currentQuestionIndex: finalBlock
      ? 60
      : nextIndexAfterCompletedBlock(blockNumber)
  };
}

export function absoluteLeaderboardScore(input: {
  correctCount: number;
  completedBlocks: number;
  durationSeconds: number;
}) {
  return leaderboardScore(input);
}

export function validateOpenRouterForExpectedIds(
  payload: unknown,
  expectedIds: string[]
) {
  const parsed = openRouterResultSchema.parse(payload);
  const ids = parsed.results.map((result) => result.questionId);
  if (expectedIds.some((id) => !ids.includes(id))) {
    throw new z.ZodError([
      {
        code: "custom",
        path: ["results"],
        message: "Missing expected question id",
        input: payload
      }
    ]);
  }
  return parsed;
}

export function applyBlockCommit(input: {
  existingBlockResult: boolean;
  correctCount: number;
  wrongCount: number;
  blockCorrect: number;
  blockWrong: number;
}) {
  if (input.existingBlockResult) {
    return {
      inserted: false,
      correctCount: input.correctCount,
      wrongCount: input.wrongCount
    };
  }
  return {
    inserted: true,
    correctCount: input.correctCount + input.blockCorrect,
    wrongCount: input.wrongCount + input.blockWrong
  };
}

export function scoreMissingAnswer(questionType: "MCQ" | "SUBJECTIVE") {
  return {
    isCorrect: false,
    gradingStatus: "WRONG" as const,
    gradingFeedback:
      questionType === "SUBJECTIVE"
        ? "No answer submitted."
        : "No option was submitted before the deadline."
  };
}

export function ownsAttempt(
  attemptUserId: string,
  sessionUserId: string | null
) {
  return Boolean(sessionUserId && attemptUserId === sessionUserId);
}

export function resolveAttemptPresentation(input: {
  dbCurrentQuestionIndex: number;
  dbStatus: "ANSWERING" | "GRADING" | "COMPLETED" | "EXPIRED";
  liveState: {
    currentQuestionIndex: number;
    status: "ANSWERING" | "GRADING" | "COMPLETED" | "EXPIRED";
  } | null;
}) {
  return {
    currentQuestionIndex:
      input.liveState?.currentQuestionIndex ?? input.dbCurrentQuestionIndex,
    status: input.liveState?.status ?? input.dbStatus
  };
}
