import { and, eq } from "drizzle-orm";
import { lt } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { attempts, users } from "@/db/schema";
import { leaderboardScore } from "@/lib/contest/leaderboard";
import { secondsBetween } from "@/lib/utils";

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
  await db
    .update(attempts)
    .set({
      status: "EXPIRED",
      completedAt: new Date(),
      updatedAt: new Date()
    })
    .where(
      and(
        eq(attempts.contestId, contestId),
        eq(attempts.status, "ANSWERING"),
        lt(attempts.expiresAt, new Date())
      )
    );
  const rowsFromDb = await db
    .select({
      attemptId: attempts.id,
      username: users.username,
      correctCount: attempts.correctCount,
      wrongCount: attempts.wrongCount,
      score: attempts.score,
      maxScore: attempts.maxScore,
      completedBlocks: attempts.completedBlocks,
      startedAt: attempts.startedAt,
      completedAt: attempts.completedAt,
      status: attempts.status
    })
    .from(attempts)
    .innerJoin(users, eq(users.id, attempts.userId))
    .where(eq(attempts.contestId, contestId));
  const rankedRows = rowsFromDb
    .map((row) => {
      const durationSeconds = secondsBetween(
        row.startedAt,
        row.completedAt ?? new Date()
      );
      return {
        ...row,
        durationSeconds,
        leaderboardScore: leaderboardScore({
          score: row.score,
          completedBlocks: row.completedBlocks,
          durationSeconds,
          completedAt: row.completedAt
        })
      };
    })
    .sort((a, b) => b.leaderboardScore - a.leaderboardScore);
  const rows = rankedRows.slice(start, start + limit).map((row, index) => ({
    rank: start + index + 1,
    attemptId: row.attemptId,
    username: row.username ?? "anonymous",
    correctCount: row.correctCount,
    wrongCount: row.wrongCount,
    score: row.score,
    maxScore: row.maxScore,
    completedBlocks: row.completedBlocks,
    status: row.status,
    durationSeconds: row.durationSeconds
  }));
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
      const rank = rankedRows.findIndex((row) => row.attemptId === attempt.id);
      currentParticipantRank = rank >= 0 ? rank + 1 : null;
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
