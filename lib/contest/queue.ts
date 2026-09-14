import { send } from "@vercel/queue";
import { env } from "@/lib/env";
import { redis } from "@/lib/redis";
import { keys } from "@/lib/contest/redis-keys";

export interface BlockJobPublisher {
  publish(input: { attemptId: string; blockNumber: number }): Promise<void>;
}

export class VercelBlockJobPublisher implements BlockJobPublisher {
  async publish(input: { attemptId: string; blockNumber: number }) {
    const idempotencyKey = `evaluate:${input.attemptId}:${input.blockNumber}`;
    const claimed = await redis.set(keys.queued(input.attemptId, input.blockNumber), "1", {
      nx: true,
      ex: 60 * 60 * 24
    });
    if (!claimed) return;
    await redis.set(keys.blockStatus(input.attemptId, input.blockNumber), "QUEUED");
    await send(env.EVALUATE_BLOCK_TOPIC, input, {
      idempotencyKey,
      retentionSeconds: 60 * 60 * 24,
      region: env.QUEUE_REGION
    });
  }
}

export const blockJobPublisher: BlockJobPublisher = new VercelBlockJobPublisher();
