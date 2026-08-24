import { prisma } from "../lib/prisma";
import { getSummary, getCategoryDeltas } from "./finance.service";
import { getBudgetProgress } from "./budget.service";
import { getAnomalies } from "./anomaly.service";
import { round2, formatINR } from "../utils/money";
import type { InsightDTO } from "../types/dto";

type NewInsight = Omit<InsightDTO, "id" | "createdAt">;

const DISCRETIONARY = ["Food", "Shopping", "Entertainment"];

/**
 * Builds insights entirely from the user's real, deterministically-computed
 * numbers, then persists them (replacing the previous set). Returns the fresh
 * insights with ids. This is NOT LLM output — it's calculated fact.
 */
export async function generateInsights(userId: string): Promise<InsightDTO[]> {
  const [summary, deltas, budgets, anomalies] = await Promise.all([
    getSummary(userId),
    getCategoryDeltas(userId),
    getBudgetProgress(userId),
    getAnomalies(userId),
  ]);

  const items: NewInsight[] = [];

  // 1) Biggest category increase vs last month
  const topIncrease = deltas.find((d) => d.delta > 0 && d.previous > 0) ?? deltas.find((d) => d.delta > 0);
  if (topIncrease && topIncrease.delta > 0) {
    const pct = topIncrease.previous > 0 ? round2((topIncrease.delta / topIncrease.previous) * 100) : 100;
    items.push({
      type: "spending",
      severity: pct >= 20 ? "warning" : "info",
      title: `${topIncrease.icon} ${topIncrease.name} spending up ${pct}%`,
      message: `Your ${topIncrease.name.toLowerCase()} spending rose ${pct}% (${formatINR(topIncrease.delta)}) compared with last month.`,
      recommendation: `Trimming ${topIncrease.name.toLowerCase()} by 20% could save about ${formatINR(topIncrease.current * 0.2)} next month.`,
      category: topIncrease.name,
      metric: pct,
    });
  }

  // 2) Savings rate movement
  const srChange = summary.trends.savingsRateChangePts;
  if (srChange >= 1) {
    items.push({
      type: "positive",
      severity: "success",
      title: `Savings rate improved by ${round2(srChange)} pts`,
      message: `Your savings rate rose to ${summary.month.savingsRate}% this month, up ${round2(srChange)} points from last month.`,
      recommendation: "Consider directing the extra savings into your investments or emergency fund.",
      metric: srChange,
    });
  } else if (srChange <= -1) {
    items.push({
      type: "saving",
      severity: "warning",
      title: `Savings rate dropped ${round2(Math.abs(srChange))} pts`,
      message: `Your savings rate fell to ${summary.month.savingsRate}% this month, down ${round2(Math.abs(srChange))} points from last month.`,
      recommendation: "Review the categories that grew this month to bring your savings rate back up.",
      metric: srChange,
    });
  }

  // 3) Budget warnings
  const exceeded = budgets.filter((b) => b.status === "exceeded");
  const approaching = budgets.filter((b) => b.status === "approaching");
  for (const b of exceeded.slice(0, 2)) {
    items.push({
      type: "budget",
      severity: "danger",
      title: `🚨 ${b.category} budget exceeded`,
      message: `You've spent ${formatINR(b.spent)} against your ${formatINR(b.limit)} ${b.category.toLowerCase()} budget — over by ${formatINR(b.overBy)}.`,
      recommendation: `Pause non-essential ${b.category.toLowerCase()} spending for the rest of the month.`,
      category: b.category,
      metric: b.pct,
    });
  }
  if (approaching.length > 0) {
    const b = approaching[0];
    items.push({
      type: "budget",
      severity: "warning",
      title: `⚠️ Close to your ${b.category} budget`,
      message: `You're at ${b.pct}% of your ${b.category.toLowerCase()} budget (${formatINR(b.spent)} of ${formatINR(b.limit)}).`,
      recommendation: `About ${formatINR(Math.max(0, b.remaining))} remaining — spend it carefully.`,
      category: b.category,
      metric: b.pct,
    });
  }

  // 4) Saving opportunity from discretionary spend
  const discTotal = deltas.filter((d) => DISCRETIONARY.includes(d.name)).reduce((s, d) => s + d.current, 0);
  if (discTotal > 0) {
    const potential = round2(discTotal * 0.15);
    items.push({
      type: "saving",
      severity: "info",
      title: "Saving opportunity",
      message: `You spent ${formatINR(discTotal)} on food, shopping and entertainment this month.`,
      recommendation: `Cutting non-essential spend by 15% could save around ${formatINR(potential)}/month.`,
      metric: potential,
    });
  }

  // 5) Positive reinforcement
  if (summary.month.net > 0) {
    items.push({
      type: "positive",
      severity: "success",
      title: "You're saving this month",
      message: `You've saved ${formatINR(summary.month.net)} so far this month (${summary.month.savingsRate}% of income).`,
      recommendation: "Keep it up — consistency compounds over time.",
      metric: summary.month.net,
    });
  }

  // 6) Anomaly surfaced as an insight
  if (anomalies.length > 0) {
    const a = anomalies[0];
    items.push({
      type: "anomaly",
      severity: "danger",
      title: "🚨 Unusual transaction pattern",
      message: a.message,
      recommendation: "If this was expected, no action needed — otherwise review the transaction.",
      category: a.category,
      metric: a.multiple,
    });
  }

  // Fallback for brand-new accounts
  if (items.length === 0) {
    items.push({
      type: "saving",
      severity: "info",
      title: "Add transactions to unlock insights",
      message: "Once you've logged a few transactions, FinPilot will surface personalized insights here.",
      recommendation: "Add your income and a few expenses to get started.",
    });
  }

  // Persist (replace previous set) and return with ids.
  await prisma.aIInsight.deleteMany({ where: { userId } });
  const created = await prisma.$transaction(
    items.map((i) =>
      prisma.aIInsight.create({
        data: {
          userId,
          type: i.type,
          severity: i.severity,
          title: i.title,
          message: i.message,
          recommendation: i.recommendation ?? null,
          category: i.category ?? null,
          metric: i.metric ?? null,
        },
      }),
    ),
  );

  return created.map((c) => ({
    id: c.id,
    type: c.type as InsightDTO["type"],
    severity: c.severity as InsightDTO["severity"],
    title: c.title,
    message: c.message,
    recommendation: c.recommendation,
    category: c.category,
    metric: c.metric,
    createdAt: c.createdAt.toISOString(),
  }));
}
