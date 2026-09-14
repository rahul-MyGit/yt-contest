import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";

export async function getPublicProfile(userId: string) {
  const [profile] = await db
    .select({
      id: users.id,
      username: users.username,
      image: users.image,
      name: users.name
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return profile ?? null;
}
