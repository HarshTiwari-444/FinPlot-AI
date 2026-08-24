import { createApp } from "./app";
import { config } from "./config/env";
import { prisma } from "./lib/prisma";

const app = createApp();

const server = app.listen(config.port, () => {
  // eslint-disable-next-line no-console
  console.log(`🚀 FinPilot API listening on http://localhost:${config.port} (${config.env})`);
  // eslint-disable-next-line no-console
  console.log(
    `   AI provider: ${config.ai.enabled ? `${config.ai.model} @ ${config.ai.baseUrl}` : "deterministic fallback (no AI_API_KEY set)"}`,
  );
});

// Graceful shutdown so Prisma disconnects cleanly.
async function shutdown(signal: string) {
  // eslint-disable-next-line no-console
  console.log(`\n${signal} received — shutting down…`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  // Force-exit if close hangs.
  setTimeout(() => process.exit(1), 10000).unref();
}

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, () => void shutdown(sig));
}
