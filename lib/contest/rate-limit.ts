import { redis } from "@/lib/redis";
import { keys } from "@/lib/contest/redis-keys";

export async function rateLimit(id: string, limit = 120, windowSeconds = 60) {
  const key = keys.rateLimit(id);
  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, windowSeconds);
  }
  return count <= limit;
}
