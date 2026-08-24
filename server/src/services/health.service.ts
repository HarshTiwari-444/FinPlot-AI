import { getMonthlySeries, getLifetimeBalance } from "./finance.service";
import { getBudgetProgress } from "./budget.service";
import { round2, mean, stddev } from "../utils/money";
import type { HealthDTO, HealthFactor } from "../types/dto";

const clamp = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, n));

/**
 * Transparent, deterministic financial-health score (0–100) built from real
 * user data across five weighted factors. Every factor exposes its own score,
 * max, and a plain-language detail so the number is fully explainable.
 */
export async function getHealthScore(userId: string): Promise<HealthDTO> {
  const [series, balance, budgets] = await Promise.all([
    getMonthlySeries(userId, 6),
    getLifetimeBalance(userId),
    getBudgetProgress(userId),
  ]);

  // Use completed months (exclude the current partial month) where possible.
  const completed = series.slice(0, -1).filter((m) => m.income > 0 || m.expense > 0);
  const basis = completed.length > 0 ? completed : series.slice(-1);

  const rate = (income: number, expense: number) => (income > 0 ? ((income - expense) / income) * 100 : 0);
  const recent = basis.slice(-3);
  const avgSavingsRate = mean(recent.map((m) => rate(m.income, m.expense)));
  const avgIncome = mean(basis.map((m) => m.income));
  const avgExpense = mean(basis.map((m) => m.expense));

  // 1) Savings rate — 30 pts (full credit at 30% savings rate)
  const savingsScore = round2(clamp((avgSavingsRate / 30) * 30, 0, 30));

  // 2) Budget adherence — 25 pts
  let budgetScore: number;
  let budgetDetail: string;
  if (budgets.length === 0) {
    budgetScore = 15;
    budgetDetail = "No budgets set yet — add budgets to strengthen this factor.";
  } else {
    const withinLimit = budgets.filter((b) => b.status !== "exceeded").length;
    budgetScore = round2((withinLimit / budgets.length) * 25);
    const exceeded = budgets.length - withinLimit;
    budgetDetail =
      exceeded === 0
        ? `All ${budgets.length} budgets are within limit.`
        : `${exceeded} of ${budgets.length} budgets exceeded this month.`;
  }

  // 3) Expense stability — 20 pts (lower month-to-month variation is better)
  const expenses = basis.map((m) => m.expense);
  const cv = avgExpense > 0 ? stddev(expenses) / avgExpense : 0;
  const stabilityScore = round2(clamp((1 - Math.min(cv, 1)) * 20, 0, 20));

  // 4) Income vs expense ratio — 15 pts
  const expenseRatio = avgIncome > 0 ? avgExpense / avgIncome : 1.5;
  const ratioScore = round2(clamp((1 - Math.min(expenseRatio, 1)) * 15, 0, 15));

  // 5) Emergency buffer — 10 pts (6 months of expenses = full credit)
  const runwayMonths = avgExpense > 0 ? balance / avgExpense : balance > 0 ? 6 : 0;
  const bufferScore = round2(clamp((runwayMonths / 6) * 10, 0, 10));

  const factors: HealthFactor[] = [
    { key: "savings", label: "Savings rate", score: savingsScore, max: 30, detail: `Averaging ${round2(avgSavingsRate)}% saved over recent months.` },
    { key: "budget", label: "Budget adherence", score: budgetScore, max: 25, detail: budgetDetail },
    { key: "stability", label: "Expense stability", score: stabilityScore, max: 20, detail: `Monthly spending varies ${round2(cv * 100)}% around your average.` },
    { key: "ratio", label: "Income / expense ratio", score: ratioScore, max: 15, detail: `You spend about ${round2(expenseRatio * 100)}% of what you earn.` },
    { key: "buffer", label: "Emergency buffer", score: bufferScore, max: 10, detail: `Balance covers roughly ${round2(runwayMonths)} months of expenses.` },
  ];

  const score = Math.round(factors.reduce((s, f) => s + f.score, 0));
  const grade = score >= 80 ? "Excellent" : score >= 65 ? "Strong" : score >= 45 ? "Fair" : "Needs work";

  // Explanation references the strongest and weakest factors.
  const byGap = [...factors].sort((a, b) => b.score / b.max - a.score / a.max);
  const strongest = byGap[0];
  const weakest = byGap[byGap.length - 1];

  const currentVsPrev = series.length >= 2 ? series[series.length - 1].expense - series[series.length - 2].expense : 0;
  const spendingNote =
    currentVsPrev > 0
      ? " Your discretionary spending has ticked up recently."
      : currentVsPrev < 0
        ? " Your spending is trending down — nicely done."
        : "";

  const explanation =
    `Your score is ${grade.toLowerCase()}. Strongest area: ${strongest.label.toLowerCase()}; ` +
    `biggest opportunity: ${weakest.label.toLowerCase()}.${spendingNote}`;

  const recommendations: string[] = [];
  for (const f of byGap.slice().reverse()) {
    if (f.score / f.max >= 0.8) continue;
    if (f.key === "savings") recommendations.push("Aim to save at least 20–30% of monthly income; automate a transfer on payday.");
    else if (f.key === "budget") recommendations.push("Review categories that exceeded budget and trim non-essential spend.");
    else if (f.key === "stability") recommendations.push("Smooth out large irregular purchases to reduce month-to-month volatility.");
    else if (f.key === "ratio") recommendations.push("Look for recurring expenses to cut so a larger share of income is retained.");
    else if (f.key === "buffer") recommendations.push("Build an emergency fund covering 3–6 months of expenses.");
    if (recommendations.length >= 3) break;
  }
  if (recommendations.length === 0) recommendations.push("You're on track — keep maintaining your current habits.");

  return { score, grade, factors, explanation, recommendations };
}
