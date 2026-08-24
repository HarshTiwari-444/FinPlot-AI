import rateLimit from "express-rate-limit";
import { config } from "../config/env";

// Per-user rate limiter for AI endpoints (chat + categorize). Keyed by the
// authenticated user id so one user can't exhaust the shared AI budget.
export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: config.ai.ratePerMin,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) => req.userId ?? req.ip ?? "anonymous",
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        message: `AI rate limit reached (${config.ai.ratePerMin}/min). Please wait a moment and try again.`,
        code: "RATE_LIMITED",
      },
    });
  },
});
