import { z } from "zod";

export const attemptStatusSchema = z.enum([
  "ANSWERING",
  "GRADING",
  "COMPLETED",
  "EXPIRED"
]);
export const blockStatusSchema = z.enum([
  "COLLECTING",
  "QUEUED",
  "PROCESSING",
  "COMPLETED",
  "FAILED"
]);

export const redisAttemptStateSchema = z.object({
  currentQuestionIndex: z.coerce.number().int().min(0).max(60),
  currentBlock: z.coerce.number().int().min(1).max(5),
  completedBlocks: z.coerce.number().int().min(0).max(5),
  status: attemptStatusSchema,
  startedAt: z.string().datetime(),
  expiresAt: z.string().datetime()
});

export type RedisAttemptState = z.infer<typeof redisAttemptStateSchema>;

export const answerInputSchema = z.object({
  questionId: z.string().min(1).max(80),
  answer: z.string().trim().min(1).max(12000)
});

export const blockSubmissionInputSchema = z.object({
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

export const queueMessageSchema = z.object({
  attemptId: z.string().min(1),
  blockNumber: z.number().int().min(1).max(5)
});

export type QueueMessage = z.infer<typeof queueMessageSchema>;
