import { z } from "zod";

export const blockSubmissionInputSchema = z.object({
  autoSubmit: z.boolean().optional(),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1).max(80),
        answer: z.string().trim().min(1).max(12000),
        submittedAt: z.string().datetime().optional()
      })
    )
    .max(12)
});
