import { z } from "zod";

const envSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  AUTH_SECRET: z.string().min(1).optional(),
  AUTH_TRUST_HOST: z.coerce.boolean().default(true),
  AUTH_GOOGLE_ID: z.string().min(1).optional(),
  AUTH_GOOGLE_SECRET: z.string().min(1).optional(),
  DATABASE_URL: z.string().min(1).default("postgres://unused"),
  UPSTASH_REDIS_REST_URL: z.string().url().default("https://unused.local"),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).default("unused"),
  OPENROUTER_API_KEY: z.string().min(1).optional(),
  OPENROUTER_MODEL: z.string().min(1).default("openai/gpt-4o-mini"),
  OPENROUTER_BASE_URL: z
    .string()
    .url()
    .default("https://openrouter.ai/api/v1"),
  OPENROUTER_APP_NAME: z.string().default("Contest Platform"),
  OPENROUTER_SITE_URL: z.string().url().default("http://localhost:3000"),
  CONTEST_DURATION_MINUTES: z.coerce.number().int().positive().default(90),
  CONTEST_ID: z.string().min(1).default("s30-technical-contest"),
  QUEUE_REGION: z.string().min(1).default("iad1"),
  EVALUATE_BLOCK_TOPIC: z.string().min(1).default("evaluate-contest-block")
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(
    `Invalid environment variables: ${parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join(", ")}`
  );
}

if (parsed.data.NODE_ENV === "production") {
  const required = [
    "AUTH_SECRET",
    "AUTH_GOOGLE_ID",
    "AUTH_GOOGLE_SECRET",
    "DATABASE_URL",
    "UPSTASH_REDIS_REST_URL",
    "UPSTASH_REDIS_REST_TOKEN",
    "OPENROUTER_API_KEY",
    "OPENROUTER_MODEL"
  ] as const;
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing production environment variables: ${missing.join(", ")}`);
  }
}

export const env = parsed.data;
