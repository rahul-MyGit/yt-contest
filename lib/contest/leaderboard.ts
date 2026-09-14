import { redis } from "@/lib/redis";
import { keys } from "@/lib/contest/redis-keys";
import { secondsBetween } from "@/lib/utils";

export function leaderboardScore(input: {
  correctCount: number;
  completedBlocks: number;
  durationSeconds: number;
  completedAt?: Date | null;
}) {
  const correct = input.correctCount * 1_000_000_000;
  const blocks = input.completedBlocks * 10_000_000_000;
  const time = Math.max(0, 999_999 - input.durationSeconds);
  const completedTie = input.completedAt
    ? Math.max(0, 999_999_999_999 - input.completedAt.getTime()) / 1_000_000
    : 0;
  return blocks + correct + time + completedTie / 1000;
}

export async function updateLeaderboard(input: {
  contestId: string;
  attemptId: string;
  username: string;
  correctCount: number;
  wrongCount: number;
  completedBlocks: number;
  startedAt: Date;
  completedAt?: Date | null;
  status: string;
}) {
  const end = input.completedAt ?? new Date();
  const durationSeconds = secondsBetween(input.startedAt, end);
  await redis.zadd(keys.leaderboard(input.contestId), {
    score: leaderboardScore({
      correctCount: input.correctCount,
      completedBlocks: input.completedBlocks,
      durationSeconds,
      completedAt: input.completedAt
    }),
    member: input.attemptId
  });
  await redis.hset(keys.leaderboardEntry(input.attemptId), {
    username: input.username,
    correctCount: input.correctCount,
    wrongCount: input.wrongCount,
    completedBlocks: input.completedBlocks,
    durationSeconds,
    status: input.status
  });
}
