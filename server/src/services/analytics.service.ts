import { fetchTransactions, categoryBreakdown, summarize } from "./finance.service";
import type { TxnWithCategory } from "./finance.service";
import { round2, ymKey, monthLabel, daysBetween, addDays, addMonths } from "../utils/money";
import { badRequest } from "../utils/httpError";
import type { AnalyticsDTO, CategorySlice } from "../types/dto";

export const ANALYTICS_RANGES = ["7d", "30d", "3m", "6m", "1y", "custom"] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

const RANGE_LABEL: Record<Exclude<AnalyticsRange, "custom">, string> = {
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "3m": "Last 3 months",
  "6m": "Last 6 months",
  "1y": "Last 12 months",
};

/**
 * Resolves a range token (7d/30d/3m/6m/1y/custom) into concrete from/to dates
 * and a human label. For "custom", explicit from/to are required and validated.
 */
export function resolveRange(
  range: AnalyticsRange,
  fromStr?: string,
  toStr?: string,
): { from: Date; to: Date; label: string } {
  const now = new Date();
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (range === "custom") {
    if (!fromStr || !toStr) throw badRequest("Custom range requires 'from' and 'to' dates.", "RANGE_REQUIRED");
    const from = new Date(fromStr);
    const customTo = new Date(toStr);
    if (Number.isNaN(from.getTime()) || Number.isNaN(customTo.getTime())) {
      throw badRequest("Invalid 'from'/'to' date.", "RANGE_INVALID");
    }
    if (from > customTo) throw badRequest("'from' must be before 'to'.", "RANGE_ORDER");
    const label = `${from.toLocaleDateString("en-IN")} – ${customTo.toLocaleDateString("en-IN")}`;
    return { from, to: customTo, label };
  }

  let from: Date;
  switch (range) {
    case "7d":
      from = addDays(to, -6);
      break;
    case "30d":
      from = addDays(to, -29);
      break;
    case "3m":
      from = addMonths(to, -3);
      break;
    case "6m":
      from = addMonths(to, -6);
      break;
    case "1y":
    default:
      from = addMonths(to, -12);
      break;
  }
  from = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 0, 0, 0, 0);
  return { from, to, label: RANGE_LABEL[range] };
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function dayLabel(d: Date): string {
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

interface Bucket {
  key: string;
  label: string;
  income: number;
  expense: number;
}

// Adaptive granularity: daily buckets for short ranges, monthly for long ranges.
function buildBuckets(from: Date, to: Date): { buckets: Bucket[]; keyOf: (d: Date) => string } {
  const span = daysBetween(from, to);
  const daily = span <= 45;
  const buckets: Bucket[] = [];

  if (daily) {
    const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    const last = new Date(to.getFullYear(), to.getMonth(), to.getDate());
    while (cursor <= last) {
      buckets.push({ key: dayKey(cursor), label: dayLabel(cursor), income: 0, expense: 0 });
      cursor.setDate(cursor.getDate() + 1);
    }
    return { buckets, keyOf: dayKey };
  }

  const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
  const last = new Date(to.getFullYear(), to.getMonth(), 1);
  while (cursor <= last) {
    buckets.push({ key: ymKey(cursor), label: monthLabel(cursor), income: 0, expense: 0 });
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return { buckets, keyOf: ymKey };
}

export async function getAnalytics(
  userId: string,
  from: Date,
  to: Date,
  label: string,
): Promise<AnalyticsDTO> {
  const txns: TxnWithCategory[] = await fetchTransactions(userId, { from, to });

  const totals = summarize(txns);
  const savingsRate = totals.income > 0 ? round2((totals.net / totals.income) * 100) : 0;

  const { buckets, keyOf } = buildBuckets(from, to);
  const index = new Map(buckets.map((b) => [b.key, b]));
  for (const t of txns) {
    const b = index.get(keyOf(t.date));
    if (!b) continue;
    if (t.type === "INCOME") b.income = round2(b.income + t.amount);
    else b.expense = round2(b.expense + t.amount);
  }

  const spendingByCategory: CategorySlice[] = categoryBreakdown(txns, "EXPENSE");

  return {
    range: { from: from.toISOString(), to: to.toISOString(), label },
    totals: { income: totals.income, expense: totals.expense, net: totals.net, savingsRate },
    spendingByCategory,
    incomeVsExpense: buckets.map((b) => ({ label: b.label, income: b.income, expense: b.expense })),
    monthlySpending: buckets.map((b) => ({ label: b.label, value: b.expense })),
    savingsTrend: buckets.map((b) => ({
      label: b.label,
      savingsRate: b.income > 0 ? round2(((b.income - b.expense) / b.income) * 100) : 0,
      net: round2(b.income - b.expense),
    })),
    topCategories: spendingByCategory.slice(0, 5),
  };
}
