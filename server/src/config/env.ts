import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGIN: z.string().default("http://localhost:5173"),

  DATABASE_URL: z.string().default("file:./dev.db"),

  JWT_SECRET: z.string().min(1).default("dev-only-change-me-to-a-long-random-string"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(10),

  AI_API_KEY: z.string().optional().default(""),
  AI_BASE_URL: z.string().default("https://api.openai.com/v1"),
  AI_MODEL: z.string().default("gpt-4o-mini"),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(20000),
  AI_RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(15),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error("❌ Invalid environment variables:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

export const config = {
  env: raw.NODE_ENV,
  isProd: raw.NODE_ENV === "production",
  port: raw.PORT,
  clientOrigins: raw.CLIENT_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean),
  databaseUrl: raw.DATABASE_URL,
  jwt: {
    secret: raw.JWT_SECRET,
    expiresIn: raw.JWT_EXPIRES_IN,
  },
  bcryptRounds: raw.BCRYPT_ROUNDS,
  ai: {
    apiKey: raw.AI_API_KEY,
    baseUrl: raw.AI_BASE_URL.replace(/\/$/, ""),
    model: raw.AI_MODEL,
    timeoutMs: raw.AI_TIMEOUT_MS,
    ratePerMin: raw.AI_RATE_LIMIT_PER_MIN,
    get enabled() {
      return Boolean(raw.AI_API_KEY && raw.AI_API_KEY.trim().length > 0);
    },
  },
};

// Loud warning if using the insecure default secret outside development.
if (config.isProd && config.jwt.secret === "dev-only-change-me-to-a-long-random-string") {
  // eslint-disable-next-line no-console
  console.warn("⚠️  JWT_SECRET is using the insecure development default in production. Set a strong secret!");
}
