# S30 Technical Contest

Production-ready Next.js App Router contest platform for a 90-minute, 60-question section-based contest.

## Architecture

- Next.js App Router handles UI and API routes on Vercel.
- TanStack Query handles client-side API mutations, result caching, and leaderboard refetching.
- Auth.js Google OAuth uses the Drizzle adapter and database sessions.
- Neon PostgreSQL stores durable users, attempts, user submissions, block results, contests, and leaderboard data.
- The question bank lives in `data/questions.ts`; API routes serialize public question fields without answer keys or rubrics.
- OpenRouter grades the two subjective/code answers in each block with Zod-validated integer scores.

## Local Setup

```bash
bun install
cp .env.example .env.local
```

Fill the environment variables for Google OAuth, Neon, and OpenRouter.

## Google OAuth

Create OAuth credentials in Google Cloud Console.

- Authorized JavaScript origin: `http://localhost:3000`
- Authorized redirect URI: `http://localhost:3000/api/auth/callback/google`
- Production redirect URI: `https://YOUR_DOMAIN/api/auth/callback/google`

Set `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, and a strong `AUTH_SECRET`.

## Neon

Use the pooled/serverless Neon connection string for `DATABASE_URL`.

```bash
bun run db:generate
bun run db:migrate
bun run db:seed
```

The migrations include Auth.js tables, username uniqueness through `lower(username)`, `UNIQUE(userId, contestId)`, `UNIQUE(attemptId, questionId)`, and `UNIQUE(attemptId, blockNumber)`. Questions are not stored in PostgreSQL; `submissions.questionId` stores the stable code-backed question id.

## OpenRouter

Set `OPENROUTER_API_KEY` and `OPENROUTER_MODEL`. The section submit API sends subjective answers in one low-temperature request and validates integer `0..5` scores before persistence.

## Contest Flow

Attempt statuses: `ANSWERING`, `GRADING`, `COMPLETED`, `EXPIRED`.

- Participants can open any unsubmitted section and answer its 12 questions in any order.
- In-progress answers are kept in React state and localStorage, with green/saved, blue/unsaved draft, and gray/empty progress states.
- Submitting a section auto-saves non-empty drafts, grades that section, stores selected MCQ options/code answers, scores, feedback, and timestamps in Neon, then locks that section.
- MCQs score 1 point each. Subjective/code questions score 0-5 points each, making every section worth 20 points and the full contest worth 100 points.
- The frontend auto-submits the active local section when the 90-minute timer expires. If the browser is closed, the backend expires the attempt on the next start/result/leaderboard request and only already-submitted sections count.
- Users can end the contest manually; this locks the attempt and only submitted sections count.

Neon stores `startedAt` and `expiresAt`, and protected APIs enforce the server deadline.

## Idempotency

Block submission first checks whether the block result already exists in Neon. New commits insert the block result, submissions, and aggregate attempt counts in one transaction.

## Running

```bash
bun run dev
bun run lint
bun run typecheck
bun run test
bun run build
```

## Deployment

1. Create the Vercel project connected to this repository.
2. Add all variables from `.env.example`.
3. Provision Neon and run migrations.
4. Run the seed script once.
5. Configure Google OAuth production redirect URI.
6. Configure OpenRouter API key/model.
7. Deploy on Vercel.

## Cost-Sensitive Choices

- MCQs are graded locally.
- Both subjective answers in a block are graded in one OpenRouter request.
- No WebSockets, Socket.IO, SSE, or automatic leaderboard polling.
- The leaderboard is calculated from DB attempt aggregates.

## Security Notes

- Emails stay private and are never returned by leaderboard APIs.
- Participant clients never receive `correctOptionId`, explanations, or grading rubrics.
- Attempts are owner-checked on every protected route.
- Participant code is stored and graded as text only; it is never executed.
