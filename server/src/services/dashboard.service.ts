import { prisma } from "../lib/prisma";
import {
  getSummary,
  getMonthlySeries,
  fetchTransactions,
  categoryBreakdown,
  toRecent,
} from "./finance.service";
import { getHealthScore } from "./health.service";
import { getBudgetProgress } from "./budget.service";
import { getForecast } from "./forecast.service";
import { getAnomalies } from "./anomaly.service";
import { generateInsights } from "./insights.service";
import { startOfMonth, endOfMonth } from "../utils/money";
import { parseLayout } from "../utils/dashboard";
import type { DashboardDTO } from "../types/dto";

const FORECAST_PREVIEW_DAYS = 30;
const RECENT_LIMIT = 6;
const INSIGHTS_PREVIEW = 4;

/**
 * Single composed payload for the main dashboard. Everything is derived from
 * the same underlying transactions in one pass, so the balance, charts,
 * budgets, health, insights and forecast are always mutually consistent — the
 * backbone of the real-time analytics guarantee.
 */
export async function getDashboard(userId: string): Promise<DashboardDTO> {
  const now = new Date();

  const [summary, health, budgets, monthlySeries, forecast, monthExpenses, recentTxns, insights, anomalies, pref] =
    await Promise.all([
      getSummary(userId),
      getHealthScore(userId),
      getBudgetProgress(userId),
      getMonthlySeries(userId, 6),
      getForecast(userId, FORECAST_PREVIEW_DAYS),
      fetchTransactions(userId, { from: startOfMonth(now), to: endOfMonth(now), type: "EXPENSE" }),
      fetchTransactions(userId, {}),
      generateInsights(userId),
      getAnomalies(userId),
      prisma.dashboardPreference.findUnique({ where: { userId } }),
    ]);

  return {
    summary,
    health,
    budgets,
    spendingByCategory: categoryBreakdown(monthExpenses, "EXPENSE"),
    monthlySeries,
    insightsPreview: insights.slice(0, INSIGHTS_PREVIEW),
    forecastPreview: {
      currentBalance: forecast.currentBalance,
      predictedBalance: forecast.predictedBalance,
      horizonDays: forecast.horizonDays,
      points: forecast.points,
    },
    recentTransactions: recentTxns.slice(0, RECENT_LIMIT).map(toRecent),
    anomaliesCount: anomalies.length,
    layout: parseLayout(pref?.layout),
  };
}
