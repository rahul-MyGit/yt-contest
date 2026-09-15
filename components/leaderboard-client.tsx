"use client";

import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatDuration } from "@/lib/format";

type Row = {
  rank: number;
  attemptId: string;
  username: string;
  correctCount: number;
  wrongCount: number;
  completedBlocks: number;
  status: string;
  durationSeconds: number;
};

type LeaderboardPayload = {
  rows: Row[];
  currentParticipantRank: number | null;
  refreshedAt: string;
};

async function fetchLeaderboard(
  contestId: string
): Promise<LeaderboardPayload> {
  const response = await fetch(
    `/api/contests/${contestId}/leaderboard?page=1&limit=50`
  );
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.message ?? "Unable to load leaderboard.");
  }
  return body;
}

export function LeaderboardClient({ contestId }: { contestId: string }) {
  const { data, error, isFetching, isLoading, refetch } = useQuery({
    queryKey: ["leaderboard", contestId, 1, 50],
    queryFn: () => fetchLeaderboard(contestId)
  });

  const rows = data?.rows ?? [];
  const rank = data?.currentParticipantRank ?? null;
  const refreshedAt = data?.refreshedAt
    ? new Date(data.refreshedAt).toLocaleTimeString()
    : "";
  const podium = rows.slice(0, 3);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Leaderboard</h1>
          <p className="text-muted-foreground">
            Unified ranking for all participants.
          </p>
        </div>
        <Button onClick={() => void refetch()} disabled={isFetching}>
          <RefreshCw
            className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
          />
          Refresh
        </Button>
      </div>
      {refreshedAt ? (
        <p className="text-sm text-muted-foreground">
          Last refreshed {refreshedAt}. Your rank: {rank ?? "not ranked yet"}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-md border border-red-400/40 bg-red-950/30 p-4 text-red-200">
          {error.message}
        </p>
      ) : null}
      {isLoading && rows.length === 0 ? (
        <div className="h-48 animate-pulse rounded-lg bg-secondary" />
      ) : null}
      {!isLoading && rows.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-muted-foreground">
            No leaderboard entries yet.
          </CardContent>
        </Card>
      ) : null}
      {podium.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-3">
          {podium.map((row) => (
            <Card key={row.attemptId}>
              <CardHeader>
                <p className="text-sm text-primary">Rank {row.rank}</p>
                <h2 className="text-xl font-semibold">{row.username}</h2>
              </CardHeader>
              <CardContent>
                <p>{row.correctCount} correct</p>
                <Progress
                  value={(row.completedBlocks / 5) * 100}
                  className="mt-3"
                />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}
      {rows.length > 0 ? (
        <Card>
          <CardContent className="overflow-x-auto pt-6">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="py-3">Rank</th>
                  <th>Username</th>
                  <th>Correct</th>
                  <th>Wrong</th>
                  <th>Blocks</th>
                  <th>Status</th>
                  <th>Duration</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.attemptId}
                    className={row.rank === rank ? "bg-primary/10" : ""}
                  >
                    <td className="py-3">{row.rank}</td>
                    <td>{row.username}</td>
                    <td>{row.correctCount}</td>
                    <td>{row.wrongCount}</td>
                    <td>{row.completedBlocks}/5</td>
                    <td>{row.status}</td>
                    <td>{formatDuration(row.durationSeconds)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
