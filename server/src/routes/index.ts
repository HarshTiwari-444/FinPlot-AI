import { Router } from "express";
import { config } from "../config/env";
import authRoutes from "./auth.routes";
import transactionRoutes from "./transaction.routes";
import dashboardRoutes from "./dashboard.routes";
import analyticsRoutes from "./analytics.routes";
import budgetRoutes from "./budget.routes";
import insightRoutes from "./insight.routes";
import forecastRoutes from "./forecast.routes";
import aiRoutes from "./ai.routes";
import categoryRoutes from "./category.routes";
import accountRoutes from "./account.routes";

const router = Router();

// Public health/config probe (no secrets — just a capability flag).
router.get("/health", (_req, res) => {
  res.json({ ok: true, aiEnabled: config.ai.enabled, time: new Date().toISOString() });
});

router.use("/auth", authRoutes);
router.use("/transactions", transactionRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/analytics", analyticsRoutes);
router.use("/budgets", budgetRoutes);
router.use("/insights", insightRoutes);
router.use("/forecast", forecastRoutes);
router.use("/ai", aiRoutes);
router.use("/categories", categoryRoutes);
router.use("/account", accountRoutes);

export default router;
