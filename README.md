# S30 Technical Contest

Production-ready Next.js App Router contest platform for a 90-minute, 60-question sequential contest.

## Architecture

- Next.js App Router handles UI and API routes on Vercel.
- Auth.js Google OAuth uses the Drizzle adapter and database sessions.
- Neon PostgreSQL stores durable users, attempts, submissions, block results, contests, and questions.
- Upstash Redis stores per-attempt live state, submitted answer copies, queue idempotency guards, and one unified leaderboard sorted set.
- Vercel Queues evaluates completed blocks with at-least-once delivery and idempotent consumers.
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

## Upstash Redis

Create an Upstash Redis database and set:

- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`

Redis key design:

- `attempt:{attemptId}:state`
- `attempt:{attemptId}:block:{n}:answers`
- `attempt:{attemptId}:block:{n}:timestamps`
- `attempt:{attemptId}:block:{n}:queued`
- `attempt:{attemptId}:block:{n}:status`
- `leaderboard:{contestId}`
- `leaderboard-entry:{attemptId}`

## OpenRouter

Set `OPENROUTER_API_KEY` and `OPENROUTER_MODEL`. The worker sends both subjective answers in one low-temperature request and validates exactly two results before persistence.

## Vercel Queue

The queue topic is `evaluate-contest-block`. `vercel.json` configures the `queue/v2beta` trigger for `app/api/queues/evaluate-block/route.ts` with controlled concurrency.

Publishing uses `@vercel/queue` `send()` with `idempotencyKey=evaluate:{attemptId}:{blockNumber}` plus a Redis `SET NX` guard. The consumer uses `handleCallback()`.

Local development uses a synchronous publisher in development mode while preserving the Redis idempotency guard. Production uses Vercel Queues.

## Contest State Machine

Attempt statuses: `ANSWERING`, `GRADING`, `COMPLETED`, `EXPIRED`.

Block statuses: `COLLECTING`, `QUEUED`, `PROCESSING`, `COMPLETED`, `FAILED`.

The frontend timer is visual only. Neon stores `startedAt` and `expiresAt`, and every protected API verifies `expiresAt = startedAt + 90 minutes`.

Answer submission uses a Redis Lua script to atomically check duplicate answers, save the answer, save the timestamp, and advance state exactly once. Same-answer retries return idempotent success; changed retries return `409 ANSWER_LOCKED`.

## Idempotency

Block evaluation first checks whether the block result already exists in Neon. New commits insert the block result, submissions, and aggregate attempt counts in one transaction. Queue retries after a successful Neon transaction synchronize Redis and the leaderboard without calling OpenRouter again.

The leaderboard uses one Redis sorted set, `leaderboard:{contestId}`, and `ZADD` absolute scores. It never uses `ZINCRBY`.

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
6. Configure Upstash Redis credentials.
7. Configure OpenRouter API key/model.
8. Deploy on Vercel.

## Cost-Sensitive Choices

- MCQs are graded locally.
- Both subjective answers in a block are graded in one OpenRouter request.
- No WebSockets, Socket.IO, SSE, or automatic leaderboard polling.
- Queue concurrency is capped in `vercel.json`.
- Redis leaderboard writes use absolute scores to avoid retry amplification.

## Security Notes

- Emails stay private and are never returned by leaderboard APIs.
- Participant clients never receive `correctOptionId`, explanations, or grading rubrics.
- Attempts are owner-checked on every protected route.
- Participant code is stored and graded as text only; it is never executed.
