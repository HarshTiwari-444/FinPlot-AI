import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { budgetSchema } from "../utils/validation";
import { getBudgetProgress, upsertBudget, deleteBudget } from "../services/budget.service";

const router = Router();
router.use(requireAuth);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json(await getBudgetProgress(req.userId!));
  }),
);

// Create or update the budget for a category (upsert keyed by user + category).
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const data = budgetSchema.parse(req.body);
    res.status(201).json(await upsertBudget(req.userId!, data));
  }),
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json(await deleteBudget(req.userId!, req.params.id));
  }),
);

export default router;
