import { Router } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { profileSchema, settingsSchema } from "../utils/validation";
import {
  updateProfile,
  updateSettings,
  getLayout,
  saveLayout,
  resetLayout,
} from "../services/account.service";

const router = Router();
router.use(requireAuth);

router.put(
  "/profile",
  asyncHandler(async (req, res) => {
    const data = profileSchema.parse(req.body);
    res.json(await updateProfile(req.userId!, data));
  }),
);

router.put(
  "/settings",
  asyncHandler(async (req, res) => {
    const data = settingsSchema.parse(req.body);
    res.json(await updateSettings(req.userId!, data));
  }),
);

// ── Dashboard layout preferences ─────────────────────────────────
router.get(
  "/preferences/dashboard",
  asyncHandler(async (req, res) => {
    res.json({ layout: await getLayout(req.userId!) });
  }),
);

router.put(
  "/preferences/dashboard",
  asyncHandler(async (req, res) => {
    // Body is sanitized in saveLayout against the canonical widget set.
    res.json({ layout: await saveLayout(req.userId!, req.body?.layout) });
  }),
);

router.post(
  "/preferences/dashboard/reset",
  asyncHandler(async (req, res) => {
    res.json({ layout: await resetLayout(req.userId!) });
  }),
);

export default router;
