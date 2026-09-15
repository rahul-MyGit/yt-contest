import { describe, expect, it } from "vitest";
import {
  applyBlockCommit,
  ownsAttempt,
  scoreMissingAnswer
} from "@/lib/contest/pure";

describe("idempotent persistence rules", () => {
  it("does not increment aggregates twice on duplicate block-result insertion", () => {
    expect(
      applyBlockCommit({
        existingBlockResult: false,
        correctCount: 8,
        wrongCount: 4,
        score: 12,
        maxScore: 20,
        blockCorrect: 9,
        blockWrong: 3,
        blockScore: 16,
        blockMaxScore: 20
      })
    ).toEqual({
      inserted: true,
      correctCount: 17,
      wrongCount: 7,
      score: 28,
      maxScore: 40
    });
    expect(
      applyBlockCommit({
        existingBlockResult: true,
        correctCount: 17,
        wrongCount: 7,
        score: 28,
        maxScore: 40,
        blockCorrect: 9,
        blockWrong: 3,
        blockScore: 16,
        blockMaxScore: 20
      })
    ).toEqual({
      inserted: false,
      correctCount: 17,
      wrongCount: 7,
      score: 28,
      maxScore: 40
    });
  });

  it("treats missing MCQ and subjective answers as incorrect", () => {
    expect(scoreMissingAnswer("MCQ").isCorrect).toBe(false);
    expect(scoreMissingAnswer("SUBJECTIVE")).toEqual({
      isCorrect: false,
      gradingStatus: "WRONG",
      gradingFeedback: "No answer submitted."
    });
  });

  it("rejects unauthorized attempt access", () => {
    expect(ownsAttempt("user-a", "user-a")).toBe(true);
    expect(ownsAttempt("user-a", "user-b")).toBe(false);
    expect(ownsAttempt("user-a", null)).toBe(false);
  });
});
