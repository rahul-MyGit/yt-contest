import { auth } from "@/auth";
import { Header } from "@/components/header";
import { UsernameModal } from "@/components/username-modal";
import { ContestClient } from "@/components/contest-client";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";

export default async function HomePage() {
  const session = await auth();
  const profile = session?.user?.id
    ? (
        await db
          .select({ username: users.username })
          .from(users)
          .where(eq(users.id, session.user.id))
          .limit(1)
      )[0]
    : null;
  return (
    <>
      <Header signedIn={Boolean(session?.user)} />
      <main className="mx-auto max-w-6xl px-4 py-10">
        {session?.user ? (
          <>
            <UsernameModal required={!profile?.username} />
            <ContestClient />
          </>
        ) : (
          <div className="rounded-lg border bg-card p-8 shadow-contest">
            <p className="text-sm font-semibold text-primary">Google sign-in required</p>
            <h1 className="mt-3 text-4xl font-bold">S30 Technical Contest</h1>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              Sign in to choose a username, start the 90-minute contest, and join the unified leaderboard.
            </p>
          </div>
        )}
      </main>
    </>
  );
}
