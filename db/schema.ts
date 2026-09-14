import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex
} from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";
import { sql } from "drizzle-orm";

export const questionTypeEnum = pgEnum("question_type", ["MCQ", "SUBJECTIVE"]);
export const categoryEnum = pgEnum("question_category", [
  "FRONTEND",
  "BACKEND",
  "DEVOPS",
  "WEB3_SOLANA",
  "AI"
]);
export const attemptStatusEnum = pgEnum("attempt_status", [
  "ANSWERING",
  "GRADING",
  "COMPLETED",
  "EXPIRED"
]);
export const gradingStatusEnum = pgEnum("grading_status", [
  "PENDING",
  "CORRECT",
  "WRONG",
  "SKIPPED"
]);

export const users = pgTable(
  "users",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    email: text("email").notNull(),
    emailVerified: timestamp("email_verified", { mode: "date" }),
    name: text("name"),
    username: text("username"),
    image: text("image"),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull()
  },
  (table) => ({
    usernameLowerUnique: uniqueIndex("users_username_lower_unique").on(
      sql`lower(${table.username})`
    ),
    emailIdx: index("users_email_idx").on(table.email)
  })
);

export const accounts = pgTable(
  "accounts",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state")
  },
  (table) => ({
    pk: primaryKey({ columns: [table.provider, table.providerAccountId] })
  })
);

export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull()
});

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull()
  },
  (table) => ({
    pk: primaryKey({ columns: [table.identifier, table.token] })
  })
);

export const contests = pgTable("contests", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  isPublished: boolean("is_published").default(false).notNull(),
  startsAt: timestamp("starts_at", { mode: "date" }),
  endsAt: timestamp("ends_at", { mode: "date" }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull()
});

export const questions = pgTable(
  "questions",
  {
    id: text("id").primaryKey(),
    contestId: text("contest_id")
      .notNull()
      .references(() => contests.id, { onDelete: "cascade" }),
    order: integer("order").notNull(),
    blockNumber: integer("block_number").notNull(),
    category: categoryEnum("category").notNull(),
    type: questionTypeEnum("type").notNull(),
    prompt: text("prompt").notNull(),
    codeLanguage: text("code_language"),
    options: jsonb("options").$type<Array<{ id: string; label: string }>>(),
    correctOptionId: text("correct_option_id"),
    explanation: text("explanation"),
    gradingRubric: text("grading_rubric"),
    maxScore: integer("max_score").default(1).notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull()
  },
  (table) => ({
    contestOrderUnique: unique("questions_contest_order_unique").on(
      table.contestId,
      table.order
    ),
    blockIdx: index("questions_block_idx").on(
      table.contestId,
      table.blockNumber
    )
  })
);

export const attempts = pgTable(
  "attempts",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    contestId: text("contest_id")
      .notNull()
      .references(() => contests.id, { onDelete: "cascade" }),
    startedAt: timestamp("started_at", { mode: "date" }).notNull(),
    expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
    completedAt: timestamp("completed_at", { mode: "date" }),
    status: attemptStatusEnum("status").default("ANSWERING").notNull(),
    currentQuestionIndex: integer("current_question_index")
      .default(0)
      .notNull(),
    completedBlocks: integer("completed_blocks").default(0).notNull(),
    correctCount: integer("correct_count").default(0).notNull(),
    wrongCount: integer("wrong_count").default(0).notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull()
  },
  (table) => ({
    userContestUnique: unique("attempts_user_contest_unique").on(
      table.userId,
      table.contestId
    ),
    contestIdx: index("attempts_contest_idx").on(table.contestId)
  })
);

export const submissions = pgTable(
  "submissions",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    attemptId: text("attempt_id")
      .notNull()
      .references(() => attempts.id, { onDelete: "cascade" }),
    contestId: text("contest_id")
      .notNull()
      .references(() => contests.id, { onDelete: "cascade" }),
    questionId: text("question_id")
      .notNull()
      .references(() => questions.id),
    blockNumber: integer("block_number").notNull(),
    selectedOptionId: text("selected_option_id"),
    answerText: text("answer_text"),
    isCorrect: boolean("is_correct").notNull(),
    gradingStatus: gradingStatusEnum("grading_status").notNull(),
    gradingFeedback: text("grading_feedback"),
    submittedAt: timestamp("submitted_at", { mode: "date" }).notNull(),
    evaluatedAt: timestamp("evaluated_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull()
  },
  (table) => ({
    attemptQuestionUnique: unique("submissions_attempt_question_unique").on(
      table.attemptId,
      table.questionId
    ),
    attemptIdx: index("submissions_attempt_idx").on(table.attemptId)
  })
);

export const blockResults = pgTable(
  "block_results",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    attemptId: text("attempt_id")
      .notNull()
      .references(() => attempts.id, { onDelete: "cascade" }),
    blockNumber: integer("block_number").notNull(),
    mcqCorrect: integer("mcq_correct").notNull(),
    mcqWrong: integer("mcq_wrong").notNull(),
    subjectiveCorrect: integer("subjective_correct").notNull(),
    subjectiveWrong: integer("subjective_wrong").notNull(),
    totalCorrect: integer("total_correct").notNull(),
    totalWrong: integer("total_wrong").notNull(),
    evaluatedAt: timestamp("evaluated_at", { mode: "date" }).notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull()
  },
  (table) => ({
    attemptBlockUnique: unique("block_results_attempt_block_unique").on(
      table.attemptId,
      table.blockNumber
    )
  })
);
