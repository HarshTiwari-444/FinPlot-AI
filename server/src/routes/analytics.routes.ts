import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { analyticsQuerySchema } from "../utils/validation";
import { getAnalytics, resolveRange } from "../services/analytics.service";

const router = Router();

router.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { range, from, to } = analyticsQuerySchema.parse(req.query);
    const resolved = resolveRange(range, from, to);
    res.json(await getAnalytics(req.userId!, resolved.from, resolved.to, resolved.label));
  }),
);

export default router;
