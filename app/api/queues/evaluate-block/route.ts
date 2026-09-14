import { QueueClient } from "@vercel/queue";
import { queueMessageSchema } from "@/lib/contest/types";
import { evaluateBlock } from "@/lib/contest/grading";
import { env } from "@/lib/env";

const queue = new QueueClient({ region: env.QUEUE_REGION });

const queueHandler = queue.handleCallback(
  async (message) => {
    const parsed = queueMessageSchema.parse(message);
    await evaluateBlock(parsed);
  },
  {
    visibilityTimeoutSeconds: 600,
    retry: (error, metadata) => {
      if (metadata.deliveryCount > 12) {
        return { acknowledge: true };
      }
      return { afterSeconds: Math.min(300, 2 ** metadata.deliveryCount * 5) };
    }
  }
);

export async function POST(request: Request) {
  return queueHandler(request);
}
