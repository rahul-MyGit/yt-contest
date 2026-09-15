# S30 Technical Contest

Production-ready Next.js App Router contest platform for a 90-minute, 60-question section-based contest.

## Architecture

- Next.js App Router handles UI and API routes on Vercel.
- Auth.js Google OAuth uses the Drizzle adapter and database sessions.
- Neon PostgreSQL stores durable users, attempts, user submissions, block results, contests, and leaderboard data.
- The question bank lives in `data/questions.ts`; API routes serialize public question fields without answer keys or rubrics.
- OpenRouter grades the two subjective/code answers in each block with Zod-validated structured JSON.

## Local Setup

```bash
bun install
cp .env.example .env.local
```

Fill the environment variables for Google OAuth, Neon, Upstash, OpenRouter, and Vercel Queue.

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

The migration includes Auth.js tables, username uniqueness through `lower(username)`, `UNIQUE(userId, contestId)`, `UNIQUE(attemptId, questionId)`, and `UNIQUE(attemptId, blockNumber)`.

## OpenRouter

Set `OPENROUTER_API_KEY` and `OPENROUTER_MODEL`. The block submit API sends both subjective answers in one low-temperature request and validates exactly two results before persistence.

## Contest State Machine

Attempt statuses: `ANSWERING`, `GRADING`, `COMPLETED`, `EXPIRED`.

The frontend timer is visual only. Neon stores `startedAt` and `expiresAt`, and every protected API verifies `expiresAt = startedAt + 90 minutes`.

The frontend stores in-progress section answers in localStorage. Submitted sections are persisted in Neon with selected option/code text, correctness, feedback, and timestamps.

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
