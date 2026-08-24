import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { prisma } from "../lib/prisma";
import type { CategoryDTO } from "../types/dto";

const router = Router();

// The fixed system category set (shared by transactions, budgets, analytics).
router.get(
  "/",
  requireAuth,
  asyncHandler(async (_req, res) => {
    const categories = await prisma.category.findMany({ orderBy: { sortOrder: "asc" } });
    const dto: CategoryDTO[] = categories.map((c) => ({
      id: c.id,
      name: c.name,
      icon: c.icon,
      color: c.color,
      type: c.type as CategoryDTO["type"],
      sortOrder: c.sortOrder,
    }));
    res.json(dto);
  }),
);

export default router;
