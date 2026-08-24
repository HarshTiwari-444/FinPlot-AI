import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import {
  round2,
  sum,
  pctChange,
  startOfMonth,
  endOfMonth,
  addMonths,
  ymKey,
  monthLabel,
} from "../utils/money";
import type {
  CategorySlice,
  MonthPoint,
  SummaryDTO,
  RecentTransaction,
  TrendPoint,
} from "../types/dto";

export type TxnWithCategory = Prisma.TransactionGetPayload<{ include: { category: true } }>;

export interface FetchOpts {
  from?: Date;
  to?: Date;
  type?: "INCOME" | "EXPENSE";
  categoryId?: string;
}

/** All queries are scoped by userId — the core of per-user data isolation. */
export async function fetchTransactions(userId: string, opts: FetchOpts = {}): Promise<TxnWithCategory[]> {
  const where: Prisma.TransactionWhereInput = { userId };
  if (opts.type) where.type = opts.type;
  if (opts.categoryId) where.categoryId = opts.categoryId;
  if (opts.from || opts.to) {
    where.date = {};
    if (opts.from) (where.date as Prisma.DateTimeFilter).gte = opts.from;
    if (opts.to) (where.date as Prisma.DateTimeFilter).lte = opts.to;
  }
  return prisma.transaction.findMany({
    where,
    include: { category: true },
    orderBy: { date: "desc" },
  });
}

export function toRecent(t: TxnWithCategory): RecentTransaction {
  return {
    id: t.id,
    type: t.type as "INCOME" | "EXPENSE",
    amount: round2(t.amount),
    description: t.description,
    date: t.date.toISOString(),
    paymentMethod: t.paymentMethod,
    category: t.category.name,
    icon: t.category.icon,
    color: t.category.color,
  };
}

export function summarize(txns: TxnWithCategory[]): { income: number; expense: number; net: number } {
  const income = sum(txns.filter((t) => t.type === "INCOME").map((t) => t.amount));
  const expense = sum(txns.filter((t) => t.type === "EXPENSE").map((t) => t.amount));
  return { income, expense, net: round2(income - expense) };
}

export function categoryBreakdown(txns: TxnWithCategory[], type: "INCOME" | "EXPENSE" = "EXPENSE"): CategorySlice[] {
  const filtered = txns.filter((t) => t.type === type);
  const total = filtered.reduce((s, t) => s + t.amount, 0);
  const map = new Map<string, CategorySlice>();
  for (const t of filtered) {
    const existing = map.get(t.categoryId);
    if (existing) {
      existing.amount = round2(existing.amount + t.amount);
      existing.count += 1;
    } else {
      map.set(t.categoryId, {
        categoryId: t.categoryId,
        name: t.category.name,
        icon: t.category.icon,
        color: t.category.color,
        amount: round2(t.amount),
        pct: 0,
        count: 1,
      });
    }
  }
  const slices = [...map.values()].sort((a, b) => b.amount - a.amount);
  for (const s of slices) s.pct = total > 0 ? round2((s.amount / total) * 100) : 0;
  return slices;
}

/** Per-month income/expense/net for the last `months` months (oldest → newest). */
export async function getMonthlySeries(userId: string, months = 6): Promise<MonthPoint[]> {
  const now = new Date();
  const from = startOfMonth(addMonths(now, -(months - 1)));
  const txns = await fetchTransactions(userId, { from, to: endOfMonth(now) });

  const buckets = new Map<string, MonthPoint>();
  for (let i = months - 1; i >= 0; i--) {
    const d = addMonths(now, -i);
    buckets.set(ymKey(d), { key: ymKey(d), label: monthLabel(d), income: 0, expense: 0, net: 0 });
  }
  for (const t of txns) {
    const b = buckets.get(ymKey(t.date));
    if (!b) continue;
    if (t.type === "INCOME") b.income = round2(b.income + t.amount);
    else b.expense = round2(b.expense + t.amount);
  }
  const series = [...buckets.values()];
  for (const b of series) b.net = round2(b.income - b.expense);
  return series;
}

/** Lifetime balance = all income − all expense (efficient groupBy). */
export async function getLifetimeBalance(userId: string): Promise<number> {
  const grouped = await prisma.transaction.groupBy({
    by: ["type"],
    where: { userId },
    _sum: { amount: true },
  });
  let income = 0;
  let expense = 0;
  for (const g of grouped) {
    if (g.type === "INCOME") income = g._sum.amount ?? 0;
    else if (g.type === "EXPENSE") expense = g._sum.amount ?? 0;
  }
  return round2(income - expense);
}

function savingsRate(income: number, expense: number): number {
  if (income <= 0) return 0;
  return round2(((income - expense) / income) * 100);
}

export async function getSummary(userId: string, currency = "INR"): Promise<SummaryDTO> {
  const now = new Date();
  const series = await getMonthlySeries(userId, 6);
  const balance = await getLifetimeBalance(userId);

  const thisM = series[series.length - 1] ?? { income: 0, expense: 0, net: 0 };
  const prevM = series[series.length - 2] ?? { income: 0, expense: 0, net: 0 };

  const monthSavings = savingsRate(thisM.income, thisM.expense);
  const prevSavings = savingsRate(prevM.income, prevM.expense);

  // Cumulative balance at each month end for the balance sparkline.
  // Anchor the final point to the true lifetime balance and walk backwards.
  const balanceSpark: TrendPoint[] = [];
  let running = balance;
  for (let i = series.length - 1; i >= 0; i--) {
    balanceSpark.unshift({ label: series[i].label, value: round2(running) });
    running = round2(running - series[i].net);
  }

  return {
    currency,
    balance,
    month: { income: thisM.income, expense: thisM.expense, net: thisM.net, savingsRate: monthSavings },
    previousMonth: {
      income: prevM.income,
      expense: prevM.expense,
      net: prevM.net,
      savingsRate: prevSavings,
    },
    trends: {
      incomeChangePct: pctChange(thisM.income, prevM.income),
      expenseChangePct: pctChange(thisM.expense, prevM.expense),
      netChangePct: pctChange(thisM.net, prevM.net),
      savingsRateChangePts: round2(monthSavings - prevSavings),
    },
    sparklines: {
      balance: balanceSpark,
      income: series.map((s) => ({ label: s.label, value: s.income })),
      expense: series.map((s) => ({ label: s.label, value: s.expense })),
      savings: series.map((s) => ({ label: s.label, value: savingsRate(s.income, s.expense) })),
    },
  };
}

/** Convenience: this-month vs last-month expense breakdown with deltas (used by insights + AI). */
export async function getCategoryDeltas(userId: string): Promise<
  { name: string; icon: string; color: string; current: number; previous: number; delta: number }[]
> {
  const now = new Date();
  const curFrom = startOfMonth(now);
  const prevFrom = startOfMonth(addMonths(now, -1));
  const prevTo = endOfMonth(addMonths(now, -1));

  const [cur, prev] = await Promise.all([
    fetchTransactions(userId, { from: curFrom, to: endOfMonth(now), type: "EXPENSE" }),
    fetchTransactions(userId, { from: prevFrom, to: prevTo, type: "EXPENSE" }),
  ]);
  const curMap = categoryBreakdown(cur, "EXPENSE");
  const prevMap = new Map(categoryBreakdown(prev, "EXPENSE").map((c) => [c.name, c.amount]));

  const names = new Set<string>([...curMap.map((c) => c.name), ...prevMap.keys()]);
  const rows = [...names].map((name) => {
    const c = curMap.find((x) => x.name === name);
    const current = c?.amount ?? 0;
    const previous = prevMap.get(name) ?? 0;
    return {
      name,
      icon: c?.icon ?? "🔖",
      color: c?.color ?? "#94A3B8",
      current: round2(current),
      previous: round2(previous),
      delta: round2(current - previous),
    };
  });
  return rows.sort((a, b) => b.delta - a.delta);
}
