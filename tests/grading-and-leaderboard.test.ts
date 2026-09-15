import { describe, expect, it } from "vitest";
import { questions } from "@/data/questions";
import {
  absoluteLeaderboardScore,
  validateOpenRouterForExpectedIds
} from "@/lib/contest/pure";

describe("grading helpers", () => {
  it("grades MCQs against private keys in memory", () => {
    const firstMcq = questions[0];
    expect(firstMcq.correctOptionId).toBe("c");
    expect("c" === firstMcq.correctOptionId).toBe(true);
    expect("b" === firstMcq.correctOptionId).toBe(false);
  });

  it("accepts partial OpenRouter output for attempted subjective answers", () => {
    expect(
      validateOpenRouterForExpectedIds(
        {
          results: [
            {
              questionId: "q-11",
              score: 4,
              feedback: "Meets requirements."
            }
          ]
        },
        ["q-11", "q-12"]
      ).results
    ).toHaveLength(1);
    expect(() =>
      validateOpenRouterForExpectedIds(
        {
          results: [
            { questionId: "q-11", score: 5, feedback: "ok" },
            { questionId: "q-11", score: 0, feedback: "duplicate" }
          ]
        },
        ["q-11", "q-12"]
      )
    ).toThrow();
  });

  it("uses absolute leaderboard scores so retries overwrite instead of incrementing", () => {
    const first = absoluteLeaderboardScore({
      score: 10,
      completedBlocks: 2,
      durationSeconds: 500
    });
    const retry = absoluteLeaderboardScore({
      score: 10,
      completedBlocks: 2,
      durationSeconds: 500
    });
    const better = absoluteLeaderboardScore({
      score: 11,
      completedBlocks: 2,
      durationSeconds: 500
    });
    expect(retry).toBe(first);
    expect(better).toBeGreaterThan(first);
  });
});
