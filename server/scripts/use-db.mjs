// Switches the Prisma datasource provider between SQLite and PostgreSQL.
// Usage:  node scripts/use-db.mjs sqlite
//         node scripts/use-db.mjs postgres
//
// The schema is written to be compatible with BOTH providers (no native enums,
// no provider-specific column types), so switching only touches the provider line.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const schemaPath = join(__dirname, "..", "prisma", "schema.prisma");

const target = (process.argv[2] || "").toLowerCase();
if (!["sqlite", "postgres", "postgresql"].includes(target)) {
  console.error('Usage: node scripts/use-db.mjs <sqlite|postgres>');
  process.exit(1);
}
const provider = target === "sqlite" ? "sqlite" : "postgresql";

if (!existsSync(schemaPath)) {
  console.error("[use-db] Could not find prisma/schema.prisma");
  process.exit(1);
}

let schema = readFileSync(schemaPath, "utf8");
const before = schema;
schema = schema.replace(/provider\s*=\s*"(sqlite|postgresql)"/, `provider = "${provider}"`);

if (schema === before) {
  console.error('[use-db] Could not find a datasource provider line to update.');
  process.exit(1);
}

writeFileSync(schemaPath, schema);
console.log(`[use-db] Prisma provider set to "${provider}".`);
console.log("[use-db] Next steps:");
if (provider === "postgresql") {
  console.log("  1) Make sure PostgreSQL is running (e.g. `docker compose up -d`).");
  console.log('  2) Set DATABASE_URL in server/.env to your Postgres connection string, e.g.');
  console.log('     DATABASE_URL="postgresql://finpilot:finpilot@localhost:5432/finpilot?schema=public"');
  console.log("  3) Run: npm run db:setup   (generate + push + seed)");
} else {
  console.log('  1) Set DATABASE_URL in server/.env to: DATABASE_URL="file:./dev.db"');
  console.log("  2) Run: npm run db:setup   (generate + push + seed)");
}
