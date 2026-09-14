import { Header } from "@/components/header";
import { auth } from "@/auth";
import { env } from "@/lib/env";
import { LeaderboardClient } from "@/components/leaderboard-client";

export default async function LeaderboardPage() {
  const session = await auth();
  return (
    <>
      <Header signedIn={Boolean(session?.user)} />
      <main className="mx-auto max-w-6xl px-4 py-10">
        <LeaderboardClient contestId={env.CONTEST_ID} />
      </main>
    </>
  );
}
