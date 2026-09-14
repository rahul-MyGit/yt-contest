import { publicQuestion, questions } from "@/data/questions";

const forbidden = ["correctOptionId", "gradingRubric", "explanation"];

for (const question of questions) {
  const serialized = publicQuestion(question) as Record<string, unknown>;
  for (const key of forbidden) {
    if (key in serialized) {
      throw new Error(`Public question ${question.id} exposes ${key}`);
    }
  }
}

console.log(
  `Verified ${questions.length} public questions do not expose private grading fields.`
);
