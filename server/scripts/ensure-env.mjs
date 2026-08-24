// Ensures server/.env exists. If not, creates it from .env.example so the app
// runs with zero manual setup (SQLite by default). Never overwrites an existing .env.
import { existsSync, copyFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const serverRoot = join(__dirname, "..");
const envPath = join(serverRoot, ".env");
const examplePath = join(serverRoot, ".env.example");

if (existsSync(envPath)) {
  console.log("[ensure-env] server/.env already exists — leaving it untouched.");
  process.exit(0);
}

try {
  if (existsSync(examplePath)) {
    copyFileSync(examplePath, envPath);
    console.log("[ensure-env] Created server/.env from .env.example (SQLite default).");
  } else {
    // Fallback minimal env if the example is missing.
    const fallback = [
      "NODE_ENV=development",
      "PORT=4000",
      "CLIENT_ORIGIN=http://localhost:5173",
      'DATABASE_URL="file:./dev.db"',
      'JWT_SECRET="dev-only-change-me-to-a-long-random-string"',
      "JWT_EXPIRES_IN=7d",
      "BCRYPT_ROUNDS=10",
      "AI_API_KEY=",
      "AI_BASE_URL=https://api.openai.com/v1",
      "AI_MODEL=gpt-4o-mini",
      "AI_TIMEOUT_MS=20000",
      "AI_RATE_LIMIT_PER_MIN=15",
      "",
    ].join("\n");
    writeFileSync(envPath, fallback);
    console.log("[ensure-env] Created server/.env with SQLite defaults.");
  }
} catch (err) {
  console.error("[ensure-env] Failed to create .env:", err);
  process.exit(1);
}
