import { z } from "zod";

export const usernameSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[A-Za-z0-9_-]+$/)
});

export function normalizeUsername(input: string) {
  return usernameSchema.parse({ username: input }).username;
}
