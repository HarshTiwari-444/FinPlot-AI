import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { aiRateLimiter } from "../middleware/aiRateLimit";
import { chatSchema, categorizeSchema } from "../utils/validation";
import { suggestCategory } from "../ai/categorize";
import { askMyMoney, getChatHistory, clearChat, SUGGESTED_QUESTIONS } from "../ai/chat";

const router = Router();
router.use(requireAuth);

// AI-assisted category suggestion (rules first, LLM refinement if configured).
router.post(
  "/categorize",
  aiRateLimiter,
  asyncHandler(async (req, res) => {
    const { description, type } = categorizeSchema.parse(req.body);
    res.json(await suggestCategory(description, type ?? "EXPENSE"));
  }),
);

// "Ask My Money" — grounded conversational finance assistant.
router.post(
  "/chat",
  aiRateLimiter,
  asyncHandler(async (req, res) => {
    const { message } = chatSchema.parse(req.body);
    res.json(await askMyMoney(req.userId!, message));
  }),
);

router.get(
  "/chat/history",
  asyncHandler(async (req, res) => {
    res.json({ messages: await getChatHistory(req.userId!), suggestions: SUGGESTED_QUESTIONS });
  }),
);

router.delete(
  "/chat",
  asyncHandler(async (req, res) => {
    await clearChat(req.userId!);
    res.status(204).send();
  }),
);

export default router;
