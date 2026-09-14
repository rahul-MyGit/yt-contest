import { handleCallback } from "@vercel/queue";
import { queueMessageSchema } from "@/lib/contest/types";
import { evaluateBlock } from "@/lib/contest/grading";

export const POST = handleCallback(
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
