import { redis } from "@/lib/redis";
import { keys } from "@/lib/contest/redis-keys";
import { getQuestionByIndex, publicQuestion } from "@/data/questions";
import { blockForQuestionIndex, isBlockEndIndex } from "@/lib/contest/rules";
import { type RedisAttemptState } from "@/lib/contest/types";

export type SaveAnswerResult =
  | {
      kind: "ACCEPTED";
      nextQuestion: ReturnType<typeof publicQuestion> | null;
      completedBlock: number | null;
    }
  | {
      kind: "ALREADY_ACCEPTED";
      nextQuestion: ReturnType<typeof publicQuestion> | null;
    }
  | { kind: "ANSWER_LOCKED" }
  | { kind: "INVALID_STATE"; message: string };

const saveAnswerScript = `
local stateKey = KEYS[1]
local answersKey = KEYS[2]
local timestampsKey = KEYS[3]
local questionId = ARGV[1]
local answer = ARGV[2]
local submittedAt = ARGV[3]
local expectedIndex = ARGV[4]
local nextIndex = ARGV[5]
local nextBlock = ARGV[6]
local nextStatus = ARGV[7]
local existing = redis.call("HGET", answersKey, questionId)
if existing then
  if existing == answer then
    return {"ALREADY_ACCEPTED", redis.call("HGET", stateKey, "currentQuestionIndex")}
  end
  return {"ANSWER_LOCKED", redis.call("HGET", stateKey, "currentQuestionIndex")}
end
local currentIndex = redis.call("HGET", stateKey, "currentQuestionIndex")
local status = redis.call("HGET", stateKey, "status")
if currentIndex ~= expectedIndex or status ~= "ANSWERING" then
  return {"INVALID_STATE", currentIndex or ""}
end
redis.call("HSET", answersKey, questionId, answer)
redis.call("HSET", timestampsKey, questionId, submittedAt)
redis.call("HSET", stateKey, "currentQuestionIndex", nextIndex, "currentBlock", nextBlock, "status", nextStatus)
return {"ACCEPTED", nextIndex}
`;

export async function saveAnswerAtomically(input: {
  attemptId: string;
  state: RedisAttemptState;
  questionId: string;
  answer: string;
}): Promise<SaveAnswerResult> {
  const expected = getQuestionByIndex(input.state.currentQuestionIndex);
  if (!expected || expected.id !== input.questionId) {
    return {
      kind: "INVALID_STATE",
      message: "Question is not currently unlocked."
    } satisfies SaveAnswerResult;
  }
  const blockNumber = blockForQuestionIndex(input.state.currentQuestionIndex);
  const completedBlock = isBlockEndIndex(input.state.currentQuestionIndex)
    ? blockNumber
    : null;
  const nextIndex = completedBlock
    ? input.state.currentQuestionIndex
    : input.state.currentQuestionIndex + 1;
  const nextStatus = completedBlock ? "GRADING" : "ANSWERING";
  const nextBlock = completedBlock
    ? blockNumber
    : blockForQuestionIndex(nextIndex);
  const submittedAt = new Date().toISOString();

  const result = (await redis.eval(
    saveAnswerScript,
    [
      keys.state(input.attemptId),
      keys.answers(input.attemptId, blockNumber),
      keys.timestamps(input.attemptId, blockNumber)
    ],
    [
      input.questionId,
      input.answer,
      submittedAt,
      String(input.state.currentQuestionIndex),
      String(nextIndex),
      String(nextBlock),
      nextStatus
    ]
  )) as [string, string];

  if (result[0] === "ANSWER_LOCKED") return { kind: "ANSWER_LOCKED" };
  if (result[0] === "INVALID_STATE") {
    return {
      kind: "INVALID_STATE",
      message: "Attempt state changed. Refresh and continue."
    };
  }
  if (result[0] === "ALREADY_ACCEPTED") {
    const retryNext = completedBlock
      ? null
      : getQuestionByIndex(input.state.currentQuestionIndex + 1);
    return {
      kind: "ALREADY_ACCEPTED",
      nextQuestion: retryNext ? publicQuestion(retryNext) : null
    };
  }
  const nextQuestion = completedBlock
    ? null
    : getQuestionByIndex(input.state.currentQuestionIndex + 1);
  return {
    kind: "ACCEPTED",
    nextQuestion: nextQuestion ? publicQuestion(nextQuestion) : null,
    completedBlock
  };
}
