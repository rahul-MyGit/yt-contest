import {
  BLOCK_COUNT,
  QUESTIONS_PER_BLOCK,
  TOTAL_QUESTIONS
} from "@/lib/constants";
import { questions } from "@/data/questions";

export function blockForQuestionIndex(currentQuestionIndex: number) {
  return Math.floor(currentQuestionIndex / QUESTIONS_PER_BLOCK) + 1;
}

export function isBlockEndIndex(currentQuestionIndex: number) {
  return (currentQuestionIndex + 1) % QUESTIONS_PER_BLOCK === 0;
}

export function nextIndexAfterCompletedBlock(blockNumber: number) {
  return blockNumber * QUESTIONS_PER_BLOCK;
}

export function assertQuestionOrdering() {
  if (questions.length !== TOTAL_QUESTIONS) {
    throw new Error("Question bank must contain exactly 60 questions.");
  }
  for (let block = 1; block <= BLOCK_COUNT; block += 1) {
    const blockQuestions = questions.filter(
      (question) => question.blockNumber === block
    );
    if (blockQuestions.length !== QUESTIONS_PER_BLOCK) {
      throw new Error(`Block ${block} must contain 12 questions.`);
    }
    const mcqs = blockQuestions.filter((question) => question.type === "MCQ");
    const subjective = blockQuestions.filter(
      (question) => question.type === "SUBJECTIVE"
    );
    if (mcqs.length !== 10 || subjective.length !== 2) {
      throw new Error(
        `Block ${block} must contain 10 MCQs and 2 subjective questions.`
      );
    }
  }
  return true;
}
