import { redis } from "@/lib/redis";
import { keys } from "@/lib/contest/redis-keys";
import {
  type RedisAttemptState,
  redisAttemptStateSchema
} from "@/lib/contest/types";

export async function initializeAttemptState(
  attemptId: string,
  state: RedisAttemptState
) {
  await redis.hset(keys.state(attemptId), state);
  for (let block = 1; block <= 5; block += 1) {
    await redis.set(
      keys.blockStatus(attemptId, block),
      block === 1 ? "COLLECTING" : "QUEUED"
    );
  }
}

export async function readAttemptState(attemptId: string) {
  const raw = await redis.hgetall<Record<string, unknown>>(
    keys.state(attemptId)
  );
  if (!raw || Object.keys(raw).length === 0) return null;
  return redisAttemptStateSchema.parse(raw);
}

export async function syncAttemptState(
  attemptId: string,
  patch: Partial<RedisAttemptState>
) {
  await redis.hset(keys.state(attemptId), patch);
}
