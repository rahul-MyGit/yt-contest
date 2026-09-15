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
  score: number;
  maxScore: number;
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
          <p className="text-base-content/60">
            Unified ranking for all participants.
          </p>
        </div>
        <Button
          onClick={() => void refetch()}
          disabled={isFetching}
          className="tap-lift bg-neutral text-neutral-content hover:bg-neutral/90"
        >
          <RefreshCw
            className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
          />
          Refresh
        </Button>
      </div>
      {refreshedAt ? (
        <p className="text-sm text-base-content/60">
          Last refreshed {refreshedAt}. Your rank: {rank ?? "not ranked yet"}
        </p>
      ) : null}
      {error ? (
        <p className="alert alert-error rounded-md py-3 text-sm">
          {error.message}
        </p>
      ) : null}
      {isLoading && rows.length === 0 ? (
        <div className="skeleton h-48 rounded-lg bg-base-200" />
      ) : null}
      {!isLoading && rows.length === 0 ? (
        <Card className="motion-panel border-base-300 bg-base-100">
          <CardContent className="pt-6 text-base-content/60">
            No leaderboard entries yet.
          </CardContent>
        </Card>
      ) : null}
      {podium.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-3">
          {podium.map((row) => (
            <Card
              key={row.attemptId}
              className="motion-panel tap-lift border-base-300 bg-base-100"
            >
              <CardHeader>
                <p className="badge badge-primary rounded-md">
                  Rank {row.rank}
                </p>
                <h2 className="text-xl font-semibold">{row.username}</h2>
              </CardHeader>
              <CardContent>
                <p className="font-medium">
                  {row.score}/{row.maxScore} points
                </p>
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
        <Card className="motion-panel border-base-300 bg-base-100">
          <CardContent className="overflow-x-auto pt-6">
            <table className="table w-full min-w-[720px] text-sm">
              <thead className="text-base-content/55">
                <tr>
                  <th className="py-3">Rank</th>
                  <th>Username</th>
                  <th>Score</th>
                  <th>MCQ</th>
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
                    <td className="font-semibold">#{row.rank}</td>
                    <td className="font-medium">{row.username}</td>
                    <td>
                      {row.score}/{row.maxScore}
                    </td>
                    <td>{row.correctCount} correct</td>
                    <td>{row.completedBlocks}/5</td>
                    <td>
                      <span className="badge badge-ghost rounded-md">
                        {row.status}
                      </span>
                    </td>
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
