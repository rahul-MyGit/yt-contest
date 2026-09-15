import { getBlockQuestions, publicQuestion } from "@/data/questions";
import { requireOwnedAttempt } from "@/lib/api/authz";
import { BLOCK_COUNT } from "@/lib/constants";
import { evaluateSubmittedBlock } from "@/lib/contest/grading";
import { blockSubmissionInputSchema } from "@/lib/contest/types";
import { jsonError } from "@/lib/utils";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ attemptId: string; blockNumber: string }> }
) {
  const { attemptId, blockNumber: rawBlockNumber } = await params;
  const blockNumber = Number(rawBlockNumber);
  if (!Number.isInteger(blockNumber) || blockNumber < 1 || blockNumber > 5) {
    return jsonError("Invalid block number.");
  }

  const result = await requireOwnedAttempt(attemptId);
  if (!result.ok) return result.response;
  if (result.attempt.status !== "ANSWERING") {
    return jsonError(
      "Attempt is not accepting submissions.",
      409,
      "NOT_ANSWERING"
    );
  }

  const parsed = blockSubmissionInputSchema.safeParse(await request.json());
  if (!parsed.success) return jsonError("Invalid section submission payload.");
  const expired = Date.now() > result.attempt.expiresAt.getTime();
  if (expired && !parsed.data.autoSubmit) {
    return jsonError("Contest time has expired.", 409, "EXPIRED");
  }

  const blockQuestions = getBlockQuestions(blockNumber);
  const blockQuestionIds = new Set(
    blockQuestions.map((question) => question.id)
  );
  const incomingIds = new Set(
    parsed.data.answers.map((answer) => answer.questionId)
  );
  if (incomingIds.size !== parsed.data.answers.length) {
    return jsonError("Duplicate answers are not allowed.");
  }
  if (
    parsed.data.answers.some(
      (answer) => !blockQuestionIds.has(answer.questionId)
    )
  ) {
    return jsonError("Submission contains a question outside this section.");
  }

  const evaluated = await evaluateSubmittedBlock({
    attemptId,
    blockNumber,
    answers: parsed.data.answers,
    finalStatus: expired ? "EXPIRED" : undefined
  });
  const nextBlock =
    evaluated.nextStatus === "ANSWERING" ? evaluated.nextBlock : null;
  const sections = Array.from({ length: BLOCK_COUNT }, (_, index) => {
    const sectionBlockNumber = index + 1;
    return {
      blockNumber: sectionBlockNumber,
      questions: getBlockQuestions(sectionBlockNumber).map(publicQuestion)
    };
  });

  return Response.json({
    status: evaluated.nextStatus,
    expired,
    blockNumber,
    blockResult: {
      correct: evaluated.blockResult.totalCorrect,
      wrong: evaluated.blockResult.totalWrong,
      score: evaluated.blockResult.totalScore,
      maxScore: evaluated.blockResult.maxScore
    },
    completedBlocks: evaluated.submittedBlocks.length,
    submittedBlocks: evaluated.submittedBlocks,
    nextBlock,
    sections
  });
}
