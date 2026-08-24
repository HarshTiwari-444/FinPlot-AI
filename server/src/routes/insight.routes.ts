import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { generateInsights } from "../services/insights.service";
import { getAnomalies } from "../services/anomaly.service";
import { getHealthScore } from "../services/health.service";

const router = Router();
router.use(requireAuth);

// Freshly (re)computed insights derived from the user's real data.
router.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json(await generateInsights(req.userId!));
  }),
);

// Financial health score (deterministic, fully explainable) — powers §17.
router.get(
  "/health",
  asyncHandler(async (req, res) => {
    res.json(await getHealthScore(req.userId!));
  }),
);

// Anomaly alerts (unusual spending) — powers the alerts section.
router.get(
  "/anomalies",
  asyncHandler(async (req, res) => {
    res.json(await getAnomalies(req.userId!));
  }),
);

export default router;
