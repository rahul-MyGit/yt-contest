import { getQuestionByIndex, publicQuestion } from "@/data/questions";
import { requireOwnedAttempt, verifyDeadline } from "@/lib/api/authz";
import { readAttemptState } from "@/lib/contest/redis-state";
import { finalizeExpiredAttempt } from "@/lib/contest/grading";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  const { attemptId } = await params;
  const result = await requireOwnedAttempt(attemptId);
  if (!result.ok) return result.response;
  const deadlineError =
    result.attempt.status === "ANSWERING"
      ? verifyDeadline(result.attempt.startedAt, result.attempt.expiresAt)
      : null;
  if (deadlineError) {
    await finalizeExpiredAttempt(attemptId);
    return deadlineError;
  }
  const state = await readAttemptState(attemptId);
  const index =
    state?.currentQuestionIndex ?? result.attempt.currentQuestionIndex;
  const question = getQuestionByIndex(index);
  return Response.json({
    attemptId,
    status: state?.status ?? result.attempt.status,
    startedAt: result.attempt.startedAt,
    expiresAt: result.attempt.expiresAt,
    currentQuestion: question ? publicQuestion(question) : null
  });
}
