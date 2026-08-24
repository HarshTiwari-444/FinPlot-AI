import { fetchTransactions, getLifetimeBalance } from "./finance.service";
import { round2, mean, stddev, addDays, daysBetween } from "../utils/money";
import type { ForecastDTO, ForecastPoint } from "../types/dto";

const LOOKBACK_DAYS = 90;

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function label(d: Date): string {
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
function iso(d: Date): string {
  return startOfDay(d).toISOString().slice(0, 10);
}

/**
 * Transparent statistical forecast. We do NOT use an opaque ML model.
 * Method: compute the user's average daily income/expense over recent history,
 * project the balance forward linearly, and draw a ±1σ band from daily
 * cash-flow volatility. Clearly communicated as an estimate.
 */
export async function getForecast(userId: string, horizonDays: number): Promise<ForecastDTO> {
  const today = startOfDay(new Date());
  const windowStart = addDays(today, -LOOKBACK_DAYS);

  const [txns, currentBalance] = await Promise.all([
    fetchTransactions(userId, { from: windowStart, to: new Date() }),
    getLifetimeBalance(userId),
  ]);

  // Observed span starts at the earliest transaction in the window (so a brand
  // new account isn't diluted by empty pre-account days).
  let earliest = today;
  for (const t of txns) {
    const d = startOfDay(t.date);
    if (d < earliest) earliest = d;
  }
  const spanStart = earliest < windowStart ? windowStart : earliest;
  const basedOnDays = Math.max(1, daysBetween(spanStart, today));

  // Daily net array across the observed span (with zero-fill).
  const dailyNet = new Map<string, number>();
  for (let i = 0; i <= basedOnDays; i++) dailyNet.set(iso(addDays(spanStart, i)), 0);

  let windowIncome = 0;
  let windowExpense = 0;
  let windowNet = 0;
  for (const t of txns) {
    const k = iso(t.date);
    if (!dailyNet.has(k)) continue;
    const signed = t.type === "INCOME" ? t.amount : -t.amount;
    dailyNet.set(k, (dailyNet.get(k) ?? 0) + signed);
    if (t.type === "INCOME") windowIncome += t.amount;
    else windowExpense += t.amount;
    windowNet += signed;
  }

  const dailyNetArr = [...dailyNet.values()];
  const avgDailyIncome = round2(windowIncome / basedOnDays);
  const avgDailyExpense = round2(windowExpense / basedOnDays);
  const avgDailyNet = round2(avgDailyIncome - avgDailyExpense);
  const dailyStd = stddev(dailyNetArr);

  const expectedIncome = round2(avgDailyIncome * horizonDays);
  const expectedExpense = round2(avgDailyExpense * horizonDays);
  const predictedBalance = round2(currentBalance + avgDailyNet * horizonDays);

  // ── Build chart points ──────────────────────────────────────
  const points: ForecastPoint[] = [];

  // History: reconstruct the recent actual balance trajectory ending at today.
  const historyDays = Math.min(basedOnDays, 30);
  let bal = round2(currentBalance - windowNet); // balance at spanStart
  // fast-forward to (today - historyDays)
  const histStart = addDays(today, -historyDays);
  for (let d = new Date(spanStart); d < histStart; d = addDays(d, 1)) {
    bal = round2(bal + (dailyNet.get(iso(d)) ?? 0));
  }
  for (let d = new Date(histStart); d <= today; d = addDays(d, 1)) {
    bal = round2(bal + (dailyNet.get(iso(d)) ?? 0));
    points.push({ date: iso(d), label: label(d), projected: bal, lower: bal, upper: bal, isHistory: true });
  }

  // Future projection with a widening ±1σ band.
  for (let t = 1; t <= horizonDays; t++) {
    const d = addDays(today, t);
    const projected = round2(currentBalance + avgDailyNet * t);
    const band = round2(dailyStd * Math.sqrt(t));
    points.push({
      date: iso(d),
      label: label(d),
      projected,
      lower: round2(projected - band),
      upper: round2(projected + band),
      isHistory: false,
    });
  }

  const confidence: ForecastDTO["confidence"] =
    basedOnDays < 21 ? "low" : basedOnDays < 60 ? "medium" : "high";

  return {
    horizonDays,
    method:
      "Linear projection of your average daily net cash flow, with a ±1σ band from daily volatility.",
    disclaimer:
      `Estimate based on your average cash flow over the last ${basedOnDays} days. ` +
      `This is a statistical projection, not a guarantee — real results will vary.`,
    currentBalance,
    expectedIncome,
    expectedExpense,
    predictedBalance,
    avgDailyNet,
    confidence,
    basedOnDays,
    points,
  };
}
