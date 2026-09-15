export const TOTAL_QUESTIONS = 60;
export const QUESTIONS_PER_BLOCK = 12;
export const BLOCK_COUNT = 5;
export const MCQS_PER_BLOCK = 10;
export const SUBJECTIVES_PER_BLOCK = 2;
export const CONTEST_DURATION_MINUTES = 90;
export const MAX_ANSWER_LENGTH = 12000;

export const CATEGORY_LABELS = {
  FRONTEND: "Frontend",
  BACKEND: "Backend",
  DEVOPS: "DevOps",
  WEB3_SOLANA: "Web3/Solana",
  AI: "AI"
} as const;

export const CONTEST_RULES = [
  "Each section contains 12 questions.",
  "MCQs score 1 point each; coding answers score 0-5 points each.",
  "Saved answers stay in this browser until the section is submitted.",
  "Submitted sections cannot be edited.",
  "The server deadline is authoritative and cannot be reset."
] as const;
