import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { attempts } from "@/db/schema";
import { jsonError } from "@/lib/utils";

type AuthFailure = { ok: false; response: Response };

export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      ok: false,
      response: jsonError("Authentication required.", 401, "UNAUTHORIZED")
    } satisfies AuthFailure;
  }
  return { ok: true, user: session.user } as const;
}

export async function requireOwnedAttempt(attemptId: string) {
  const authResult = await requireUser();
  if (!authResult.ok) return authResult;
  const [attempt] = await db
    .select()
    .from(attempts)
    .where(
      and(eq(attempts.id, attemptId), eq(attempts.userId, authResult.user.id))
    )
    .limit(1);
  if (!attempt) {
    return {
      ok: false,
      response: jsonError("Attempt not found.", 404, "NOT_FOUND")
    } satisfies AuthFailure;
  }
  return { ok: true, user: authResult.user, attempt } as const;
}

export function verifyDeadline(startedAt: Date, expiresAt: Date) {
  const expected = startedAt.getTime() + 90 * 60 * 1000;
  if (expiresAt.getTime() !== expected) {
    return jsonError("Invalid attempt deadline.", 409, "INVALID_DEADLINE");
  }
  if (Date.now() > expiresAt.getTime()) {
    return jsonError("Contest time has expired.", 409, "EXPIRED");
  }
  return null;
}
