import Link from "next/link";
import { Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signIn, signOut } from "@/auth";

export function Header({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="border-b bg-background/75 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Link href="/" className="flex items-center gap-3 font-semibold">
          <span className="grid h-9 w-9 place-items-center rounded-md bg-primary text-primary-foreground">
            <Trophy className="h-5 w-5" />
          </span>
          S30 Technical Contest
        </Link>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost">
            <Link href="/leaderboard">Leaderboard</Link>
          </Button>
          {signedIn ? (
            <form
              action={async () => {
                "use server";
                await signOut();
              }}
            >
              <Button variant="secondary">Sign out</Button>
            </form>
          ) : (
            <form
              action={async () => {
                "use server";
                await signIn("google");
              }}
            >
              <Button>Sign in</Button>
            </form>
          )}
        </div>
      </div>
    </header>
  );
}
