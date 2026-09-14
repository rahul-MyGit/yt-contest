import { describe, expect, it } from "vitest";
import { questions } from "@/data/questions";
import {
  absoluteLeaderboardScore,
  validateOpenRouterForExpectedIds
} from "@/lib/contest/pure";

describe("grading helpers", () => {
  it("grades MCQs against private keys in memory", () => {
    const firstMcq = questions[0];
    expect(firstMcq.correctOptionId).toBe("a");
    expect("a" === firstMcq.correctOptionId).toBe(true);
    expect("b" === firstMcq.correctOptionId).toBe(false);
  });

  it("validates OpenRouter output shape and expected ids", () => {
    expect(
      validateOpenRouterForExpectedIds(
        {
          results: [
            {
              questionId: "q-11",
              isCorrect: true,
              feedback: "Meets requirements."
            },
            {
              questionId: "q-12",
              isCorrect: false,
              feedback: "Missing cleanup."
            }
          ]
        },
        ["q-11", "q-12"]
      ).results
    ).toHaveLength(2);
    expect(() =>
      validateOpenRouterForExpectedIds(
        {
          results: [
            { questionId: "q-11", isCorrect: true, feedback: "ok" },
            { questionId: "q-11", isCorrect: false, feedback: "duplicate" }
          ]
        },
        ["q-11", "q-12"]
      )
    ).toThrow();
  });

  it("uses absolute leaderboard scores so retries overwrite instead of incrementing", () => {
    const first = absoluteLeaderboardScore({
      correctCount: 10,
      completedBlocks: 2,
      durationSeconds: 500
    });
    const retry = absoluteLeaderboardScore({
      correctCount: 10,
      completedBlocks: 2,
      durationSeconds: 500
    });
    const better = absoluteLeaderboardScore({
      correctCount: 11,
      completedBlocks: 2,
      durationSeconds: 500
    });
    expect(retry).toBe(first);
    expect(better).toBeGreaterThan(first);
  });
});
