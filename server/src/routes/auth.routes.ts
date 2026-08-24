import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { registerSchema, loginSchema } from "../utils/validation";
import { registerUser, loginUser, loginDemo, getUserById } from "../services/auth.service";
import { config } from "../config/env";

const router = Router();

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const data = registerSchema.parse(req.body);
    const result = await registerUser(data);
    res.status(201).json(result);
  }),
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const data = loginSchema.parse(req.body);
    const result = await loginUser(data);
    res.json(result);
  }),
);

// One-click login to the seeded demo account.
router.post(
  "/demo",
  asyncHandler(async (_req, res) => {
    const result = await loginDemo();
    res.json(result);
  }),
);

// Logout is stateless (client discards the JWT); endpoint exists for symmetry.
router.post("/logout", (_req, res) => {
  res.json({ ok: true });
});

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await getUserById(req.userId!);
    res.json({ user, aiEnabled: config.ai.enabled });
  }),
);

export default router;
