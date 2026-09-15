import { z } from "zod";
import { env, requireEnv } from "@/lib/env";
import type { ContestQuestion } from "@/data/questions";

export const openRouterResultSchema = z
  .object({
    results: z.array(
      z.object({
        questionId: z.string(),
        isCorrect: z.boolean(),
        feedback: z.string().max(500)
      })
    )
  })
  .superRefine((value, ctx) => {
    const ids = value.results.map((result) => result.questionId);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: "custom", message: "Duplicate question IDs" });
    }
  });

export async function gradeSubjectiveWithOpenRouter(input: {
  questions: ContestQuestion[];
  answers: Array<{ questionId: string; answer: string }>;
}) {
  const expectedIds = input.questions.map((question) => question.id);
  const answerById = new Map(
    input.answers.map((answer) => [answer.questionId, answer.answer])
  );
  const nonEmpty = input.answers.filter(
    (answer) => answer.answer.trim().length > 0
  );
  if (nonEmpty.length === 0) {
    return expectedIds.map((questionId) => ({
      questionId,
      isCorrect: false,
      feedback: "No answer submitted."
    }));
  }
  if (!env.OPENROUTER_API_KEY) {
    requireEnv(["OPENROUTER_API_KEY", "OPENROUTER_MODEL"]);
  }

  const response = await fetch(`${env.OPENROUTER_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": env.OPENROUTER_SITE_URL,
      "X-Title": env.OPENROUTER_APP_NAME
    },
    body: JSON.stringify({
      model: env.OPENROUTER_MODEL,
      temperature: 0.1,
      max_tokens: 700,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            'You are a strict pass/fail technical contest grader. Return only JSON matching {"results":[{"questionId":"...","isCorrect":true,"feedback":"short"}]}. Grade using the rubrics and do not execute code.'
        },
        {
          role: "user",
          content: JSON.stringify({
            questions: input.questions.map((question) => ({
              questionId: question.id,
              prompt: question.prompt,
              rubric: question.gradingRubric
            })),
            answers: nonEmpty
          })
        }
      ]
    })
  });
  if (!response.ok) {
    throw new Error(`OpenRouter grading failed with ${response.status}`);
  }
  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content;
  const parsed = openRouterResultSchema.parse(JSON.parse(content));
  const resultById = new Map(
    parsed.results
      .filter((result) => expectedIds.includes(result.questionId))
      .map((result) => [result.questionId, result])
  );
  return expectedIds.map((questionId) => {
    const returned = resultById.get(questionId);
    if (returned) return returned;
    const answer = answerById.get(questionId)?.trim() ?? "";
    return {
      questionId,
      isCorrect: false,
      feedback: answer
        ? "Grading response was missing for this answer."
        : "No answer submitted."
    };
  });
}
