import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { attempts } from "@/db/schema";
import { redis } from "@/lib/redis";
import { keys } from "@/lib/contest/redis-keys";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ contestId: string }> }
) {
  const { contestId } = await params;
  const { searchParams } = new URL(request.url);
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const limit = Math.min(
    100,
    Math.max(1, Number(searchParams.get("limit") ?? 50))
  );
  const start = (page - 1) * limit;
  const end = start + limit - 1;
  const ids = (await redis.zrange(keys.leaderboard(contestId), start, end, {
    rev: true
  })) as string[];
  const rows = await Promise.all(
    ids.map(async (attemptId, index) => {
      const data = await redis.hgetall<Record<string, string>>(
        keys.leaderboardEntry(attemptId)
      );
      return {
        rank: start + index + 1,
        attemptId,
        username: data?.username ?? "anonymous",
        correctCount: Number(data?.correctCount ?? 0),
        wrongCount: Number(data?.wrongCount ?? 0),
        completedBlocks: Number(data?.completedBlocks ?? 0),
        status: data?.status ?? "ANSWERING",
        durationSeconds: Number(data?.durationSeconds ?? 0)
      };
    })
  );
  const session = await auth();
  let currentParticipantRank: number | null = null;
  if (session?.user?.id) {
    const [attempt] = await db
      .select({ id: attempts.id })
      .from(attempts)
      .where(
        and(
          eq(attempts.userId, session.user.id),
          eq(attempts.contestId, contestId)
        )
      )
      .limit(1);
    if (attempt) {
      const rank = await redis.zrevrank(
        keys.leaderboard(contestId),
        attempt.id
      );
      currentParticipantRank = typeof rank === "number" ? rank + 1 : null;
    }
  }
  return Response.json({
    page,
    limit,
    rows,
    currentParticipantRank,
    refreshedAt: new Date().toISOString()
  });
}
