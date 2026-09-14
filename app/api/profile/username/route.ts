import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/api/authz";
import { jsonError } from "@/lib/utils";

const usernameSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[A-Za-z0-9_-]+$/)
});

export async function POST(request: Request) {
  const authResult = await requireUser();
  if (!authResult.ok) return authResult.response;
  const parsed = usernameSchema.safeParse(await request.json());
  if (!parsed.success) {
    return jsonError("Username must be 3-24 characters using letters, numbers, underscores, or hyphens.");
  }
  const username = parsed.data.username;
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.username}) = lower(${username}) and ${users.id} <> ${authResult.user.id}`)
    .limit(1);
  if (existing.length > 0) {
    return jsonError("Username is already taken.", 409, "USERNAME_TAKEN");
  }
  const [updated] = await db
    .update(users)
    .set({ username, updatedAt: new Date() })
    .where(eq(users.id, authResult.user.id))
    .returning({ username: users.username });
  return Response.json({ username: updated.username });
}
