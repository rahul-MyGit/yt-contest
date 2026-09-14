import { describe, expect, it } from "vitest";
import { publicQuestion, questions } from "@/data/questions";

describe("client question serialization", () => {
  it("does not expose answer keys or rubrics", () => {
    const serialized = publicQuestion(questions[0]);
    expect(serialized).not.toHaveProperty("correctOptionId");
    expect(serialized).not.toHaveProperty("gradingRubric");
    expect(serialized).not.toHaveProperty("explanation");
  });

  it("strips private fields for every seeded question", () => {
    for (const question of questions) {
      const serialized = publicQuestion(question);
      expect(Object.keys(serialized)).not.toContain("correctOptionId");
      expect(Object.keys(serialized)).not.toContain("gradingRubric");
      expect(Object.keys(serialized)).not.toContain("explanation");
    }
  });
});
