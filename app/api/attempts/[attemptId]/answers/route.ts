import { answerInputSchema } from "@/lib/contest/types";
import { requireOwnedAttempt, verifyDeadline } from "@/lib/api/authz";
import { jsonError } from "@/lib/utils";
import { readAttemptState } from "@/lib/contest/redis-state";
import { saveAnswerAtomically } from "@/lib/contest/answer-flow";
import { blockJobPublisher } from "@/lib/contest/queue";
import { rateLimit } from "@/lib/contest/rate-limit";
import { finalizeExpiredAttempt } from "@/lib/contest/grading";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  const { attemptId } = await params;
  const result = await requireOwnedAttempt(attemptId);
  if (!result.ok) return result.response;
  if (!(await rateLimit(`answer:${result.user.id}`, 180, 60))) {
    return jsonError("Too many requests.", 429, "RATE_LIMITED");
  }
  const deadlineError = verifyDeadline(
    result.attempt.startedAt,
    result.attempt.expiresAt
  );
  if (deadlineError) {
    await finalizeExpiredAttempt(attemptId);
    return deadlineError;
  }
  const parsed = answerInputSchema.safeParse(await request.json());
  if (!parsed.success) return jsonError("Invalid answer payload.");
  const state = await readAttemptState(attemptId);
  if (!state)
    return jsonError("Attempt state is unavailable.", 409, "STATE_MISSING");
  if (state.status !== "ANSWERING") {
    return jsonError("Attempt is not accepting answers.", 409, "NOT_ANSWERING");
  }
  const saved = await saveAnswerAtomically({
    attemptId,
    state,
    questionId: parsed.data.questionId,
    answer: parsed.data.answer
  });
  if (saved.kind === "ANSWER_LOCKED") {
    return jsonError(
      "Your submitted answer cannot be changed.",
      409,
      "ANSWER_LOCKED"
    );
  }
  if (saved.kind === "INVALID_STATE") {
    return jsonError(saved.message, 409, "INVALID_QUESTION");
  }
  if (saved.kind === "ALREADY_ACCEPTED") {
    return Response.json({
      status: "ALREADY_ACCEPTED",
      message: "This answer was already submitted.",
      nextQuestion: saved.nextQuestion
    });
  }
  if (saved.completedBlock) {
    await blockJobPublisher.publish({
      attemptId,
      blockNumber: saved.completedBlock
    });
    return Response.json({
      status: "GRADING",
      blockNumber: saved.completedBlock
    });
  }
  return Response.json({
    status: "ANSWERING",
    nextQuestion: saved.nextQuestion
  });
}
