import { describe, expect, it } from "vitest";
import { publicQuestion, questions } from "@/data/questions";

describe("client question serialization", () => {
  it("does not expose answer keys or rubrics", () => {
    const serialized = publicQuestion(questions[0]);
    expect(serialized).not.toHaveProperty("correctOptionId");
    expect(serialized).not.toHaveProperty("gradingRubric");
    expect(serialized).not.toHaveProperty("explanation");
  });
});
