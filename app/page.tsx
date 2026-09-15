import { auth } from "@/auth";
import { Header } from "@/components/header";
import { UsernameModal } from "@/components/username-modal";
import { ContestClient } from "@/components/contest-client";
import { getPublicProfile } from "@/lib/profile";

export default async function HomePage() {
  const session = await auth();
  const profile = session?.user?.id
    ? await getPublicProfile(session.user.id)
    : null;
  return (
    <>
      <Header signedIn={Boolean(session?.user)} />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        {session?.user ? (
          <>
            <UsernameModal required={!profile?.username} />
            <ContestClient />
          </>
        ) : (
          <div className="card motion-panel border border-base-300 bg-base-100 p-8 text-base-content shadow-[0_22px_70px_rgba(15,23,42,0.1)]">
            <p className="text-sm font-semibold text-primary">
              Google sign-in required
            </p>
            <h1 className="mt-3 text-4xl font-bold">S30 Technical Contest</h1>
            <p className="mt-3 max-w-2xl text-base-content/65">
              Sign in to choose a username, start the 90-minute contest, and
              join the unified leaderboard.
            </p>
          </div>
        )}
      </main>
    </>
  );
}
