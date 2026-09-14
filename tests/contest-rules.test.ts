import { describe, expect, it } from "vitest";
import { questions } from "@/data/questions";
import {
  assertQuestionOrdering,
  blockForQuestionIndex
} from "@/lib/contest/rules";

describe("contest question structure", () => {
  it("contains exactly 60 ordered questions", () => {
    expect(questions).toHaveLength(60);
    expect(assertQuestionOrdering()).toBe(true);
  });

  it("calculates blocks from trusted current index", () => {
    expect(blockForQuestionIndex(0)).toBe(1);
    expect(blockForQuestionIndex(11)).toBe(1);
    expect(blockForQuestionIndex(12)).toBe(2);
    expect(blockForQuestionIndex(59)).toBe(5);
  });

  it("keeps every block as 10 MCQs followed by 2 subjective questions", () => {
    for (let block = 1; block <= 5; block += 1) {
      const blockQuestions = questions.filter(
        (question) => question.blockNumber === block
      );
      expect(
        blockQuestions.slice(0, 10).every((question) => question.type === "MCQ")
      ).toBe(true);
      expect(
        blockQuestions
          .slice(10)
          .every((question) => question.type === "SUBJECTIVE")
      ).toBe(true);
    }
  });
});
