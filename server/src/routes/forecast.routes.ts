import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { forecastQuerySchema } from "../utils/validation";
import { getForecast } from "../services/forecast.service";

const router = Router();

router.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { horizon } = forecastQuerySchema.parse(req.query);
    res.json(await getForecast(req.userId!, horizon));
  }),
);

export default router;
