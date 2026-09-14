import { z } from "zod";
import { env } from "@/lib/env";
import type { ContestQuestion } from "@/data/questions";

export const openRouterResultSchema = z
  .object({
    results: z
      .array(
        z.object({
          questionId: z.string(),
          isCorrect: z.boolean(),
          feedback: z.string().max(500)
        })
      )
      .length(2)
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
  const nonEmpty = input.answers.filter((answer) => answer.answer.trim().length > 0);
  if (nonEmpty.length === 0) {
    return expectedIds.map((questionId) => ({
      questionId,
      isCorrect: false,
      feedback: "No answer submitted."
    }));
  }
  if (!env.OPENROUTER_API_KEY) {
    throw new Error("OPENROUTER_API_KEY is required to grade subjective answers.");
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
            "You are a strict pass/fail technical contest grader. Return only JSON matching {\"results\":[{\"questionId\":\"...\",\"isCorrect\":true,\"feedback\":\"short\"}]}. Grade using the rubrics and do not execute code."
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
  const returnedIds = new Set(parsed.results.map((result) => result.questionId));
  if (expectedIds.some((id) => !returnedIds.has(id))) {
    throw new Error("OpenRouter response omitted an expected question.");
  }
  return parsed.results;
}
