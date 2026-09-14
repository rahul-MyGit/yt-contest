import { QueueClient } from "@vercel/queue";
import { env } from "@/lib/env";
import { redis } from "@/lib/redis";
import { keys } from "@/lib/contest/redis-keys";
import { evaluateBlock } from "@/lib/contest/grading";

export interface BlockJobPublisher {
  publish(input: { attemptId: string; blockNumber: number }): Promise<void>;
}

export class VercelBlockJobPublisher implements BlockJobPublisher {
  async publish(input: { attemptId: string; blockNumber: number }) {
    const idempotencyKey = `evaluate:${input.attemptId}:${input.blockNumber}`;
    const claimed = await redis.set(
      keys.queued(input.attemptId, input.blockNumber),
      "1",
      {
        nx: true,
        ex: 60 * 60 * 24
      }
    );
    if (!claimed) return;
    await redis.set(
      keys.blockStatus(input.attemptId, input.blockNumber),
      "QUEUED"
    );
    const queue = new QueueClient({ region: env.QUEUE_REGION });
    await queue.send(env.EVALUATE_BLOCK_TOPIC, input, {
      idempotencyKey,
      retentionSeconds: 60 * 60 * 24
    });
  }
}

export class SynchronousDevelopmentPublisher implements BlockJobPublisher {
  async publish(input: { attemptId: string; blockNumber: number }) {
    const claimed = await redis.set(
      keys.queued(input.attemptId, input.blockNumber),
      "1",
      {
        nx: true,
        ex: 60 * 60 * 24
      }
    );
    if (!claimed) return;
    await evaluateBlock(input);
  }
}

export const blockJobPublisher: BlockJobPublisher =
  env.NODE_ENV === "development"
    ? new SynchronousDevelopmentPublisher()
    : new VercelBlockJobPublisher();
