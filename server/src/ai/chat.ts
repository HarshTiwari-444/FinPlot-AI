import { config } from "../config/env";
import { prisma } from "../lib/prisma";
import { chatCompletion, type ChatTurn } from "./ai.provider";
import {
  getSummary,
  getCategoryDeltas,
  fetchTransactions,
  categoryBreakdown,
} from "../services/finance.service";
import { getBudgetProgress } from "../services/budget.service";
import { getAnomalies } from "../services/anomaly.service";
import { getHealthScore } from "../services/health.service";
import { round2, formatINR, startOfMonth, endOfMonth } from "../utils/money";
import type { ChatMessageDTO, ChatResponseDTO } from "../types/dto";

const DISCRETIONARY = ["Food", "Shopping", "Entertainment"];
const HISTORY_TURNS = 8;

export const SUGGESTED_QUESTIONS = [
  "Why did my expenses increase this month?",
  "Where am I spending the most?",
  "How much can I save next month?",
  "Give me a budget for next month.",
  "Which expenses can I reduce?",
];

const SYSTEM_PROMPT =
  "You are FinPilot AI, a concise personal-finance assistant. Answer the user's question using ONLY the " +
  "financial data provided below about THIS specific user. All amounts are Indian Rupees (₹). Never invent " +
  "figures that are not derivable from the data. Be specific and actionable, reference the user's real numbers, " +
  "and keep answers short (a few sentences or a compact bulleted list). If the data is insufficient to answer, " +
  "say so plainly rather than guessing.";

interface FinancialContext {
  balance: number;
  month: { income: number; expense: number; net: number; savingsRate: number };
  expenseChangePct: number;
  topSpending: { name: string; amount: number; pct: number }[];
  movers: { name: string; delta: number; current: number; previous: number }[];
  budgets: { category: string; spent: number; limit: number; pct: number; status: string }[];
  anomalies: { description: string; amount: number; multiple: number; category: string }[];
  health: { score: number; grade: string };
  text: string;
}

/**
 * Assembles a compact, factual snapshot of the user's finances. Every number
 * here is computed deterministically by our services — the LLM only *explains*
 * these numbers, it never produces them. This is the core of keeping AI answers
 * grounded and user-specific.
 */
export async function buildFinancialContext(userId: string): Promise<FinancialContext> {
  const now = new Date();
  const [summary, deltas, budgets, anomalies, health, monthExpenses] = await Promise.all([
    getSummary(userId),
    getCategoryDeltas(userId),
    getBudgetProgress(userId),
    getAnomalies(userId),
    getHealthScore(userId),
    fetchTransactions(userId, { from: startOfMonth(now), to: endOfMonth(now), type: "EXPENSE" }),
  ]);

  const topSpending = categoryBreakdown(monthExpenses, "EXPENSE")
    .slice(0, 6)
    .map((c) => ({ name: c.name, amount: c.amount, pct: c.pct }));

  const movers = deltas
    .filter((d) => Math.abs(d.delta) >= 1)
    .slice(0, 5)
    .map((d) => ({ name: d.name, delta: d.delta, current: d.current, previous: d.previous }));

  const budgetCtx = budgets.map((b) => ({
    category: b.category,
    spent: b.spent,
    limit: b.limit,
    pct: b.pct,
    status: b.status,
  }));

  const anomalyCtx = anomalies.slice(0, 3).map((a) => ({
    description: a.description,
    amount: a.amount,
    multiple: a.multiple,
    category: a.category,
  }));

  // Human-readable serialization handed to the model.
  const lines: string[] = [];
  lines.push(`Current balance: ${formatINR(summary.balance)}`);
  lines.push(
    `This month — income: ${formatINR(summary.month.income)}, expenses: ${formatINR(summary.month.expense)}, ` +
      `net saved: ${formatINR(summary.month.net)} (savings rate ${summary.month.savingsRate}%).`,
  );
  lines.push(
    `Last month — income: ${formatINR(summary.previousMonth.income)}, expenses: ${formatINR(summary.previousMonth.expense)}, ` +
      `savings rate ${summary.previousMonth.savingsRate}%.`,
  );
  lines.push(`Expenses changed ${summary.trends.expenseChangePct}% vs last month.`);
  if (topSpending.length > 0) {
    lines.push(
      "Top spending categories this month: " +
        topSpending.map((t) => `${t.name} ${formatINR(t.amount)} (${t.pct}%)`).join(", ") + ".",
    );
  }
  const upMovers = movers.filter((m) => m.delta > 0);
  if (upMovers.length > 0) {
    lines.push(
      "Biggest increases vs last month: " +
        upMovers.map((m) => `${m.name} +${formatINR(m.delta)}`).join(", ") + ".",
    );
  }
  if (budgetCtx.length > 0) {
    lines.push(
      "Budgets: " +
        budgetCtx
          .map((b) => `${b.category} ${formatINR(b.spent)}/${formatINR(b.limit)} (${b.pct}%, ${b.status})`)
          .join(", ") + ".",
    );
  }
  if (anomalyCtx.length > 0) {
    lines.push(
      "Unusual transactions: " +
        anomalyCtx.map((a) => `${a.category} ${formatINR(a.amount)} (~${a.multiple}x usual)`).join(", ") + ".",
    );
  }
  lines.push(`Financial health score: ${health.score}/100 (${health.grade}).`);

  return {
    balance: summary.balance,
    month: summary.month,
    expenseChangePct: summary.trends.expenseChangePct,
    topSpending,
    movers,
    budgets: budgetCtx,
    anomalies: anomalyCtx,
    health: { score: health.score, grade: health.grade },
    text: `USER FINANCIAL DATA:\n${lines.join("\n")}`,
  };
}

/**
 * Deterministic answer used when no AI key is configured OR the provider fails.
 * Pattern-matches the question against the demo's core intents and composes a
 * reply from the *real* computed numbers — so "Ask My Money" is always useful,
 * never a dead feature, and never fabricated.
 */
export function fallbackAnswer(question: string, ctx: FinancialContext): string {
  const q = question.toLowerCase();
  const disc = ctx.topSpending.filter((t) => DISCRETIONARY.includes(t.name));
  const discTotal = round2(disc.reduce((s, t) => s + t.amount, 0));

  // "Why did my expenses increase?"
  if (/(increase|increas|higher|went up|go up|more this month|why.*(expense|spend))/.test(q)) {
    const up = ctx.movers.filter((m) => m.delta > 0).slice(0, 3);
    if (up.length === 0) {
      return `Your expenses didn't rise materially this month — total spending is ${formatINR(ctx.month.expense)}, about ${ctx.expenseChangePct}% versus last month.`;
    }
    const total = round2(up.reduce((s, m) => s + m.delta, 0));
    const bullets = up.map((m) => `• ${m.name}: +${formatINR(m.delta)}`).join("\n");
    return (
      `Your expenses increased by about ${formatINR(total)} this month.\n\n${bullets}\n\n` +
      `Your largest increase was ${up[0].name}. Reducing it by 20% could save roughly ${formatINR(round2(up[0].current * 0.2))} next month.`
    );
  }

  // "Where am I spending the most?"
  if (/(where.*spend|most.*spend|spending most|biggest (expense|categor)|top categor)/.test(q)) {
    if (ctx.topSpending.length === 0) return "You have no recorded expenses yet this month.";
    const bullets = ctx.topSpending
      .slice(0, 3)
      .map((t) => `• ${t.name}: ${formatINR(t.amount)} (${t.pct}%)`)
      .join("\n");
    return `This month you're spending the most on:\n\n${bullets}\n\nTotal expenses so far: ${formatINR(ctx.month.expense)}.`;
  }

  // "How much can I save next month?"
  if (/(how much.*save|save next month|can i save|saving potential)/.test(q)) {
    const potential = round2(discTotal * 0.15);
    return (
      `You saved ${formatINR(ctx.month.net)} this month (${ctx.month.savingsRate}% of income). ` +
      `Your discretionary spending (food, shopping, entertainment) totals ${formatINR(discTotal)} — ` +
      `trimming it by 15% could add about ${formatINR(potential)} to next month's savings.`
    );
  }

  // "Give me a budget for next month."
  if (/(budget for next month|make.*budget|suggest.*budget|plan.*budget|create.*budget)/.test(q)) {
    if (ctx.topSpending.length === 0) return "Add a few expenses first and I can suggest realistic category budgets.";
    const bullets = ctx.topSpending
      .slice(0, 5)
      .map((t) => `• ${t.name}: ${formatINR(Math.max(100, Math.round((t.amount * 0.9) / 100) * 100))}`)
      .join("\n");
    return `Based on your recent spending, a realistic budget for next month (about 10% below current spend):\n\n${bullets}`;
  }

  // "Which expenses can I reduce?"
  if (/(reduce|cut|lower|trim|save on).*(expense|spend|cost|money)|which.*reduce/.test(q)) {
    if (disc.length === 0) return "Your discretionary spending is already low — focus on keeping fixed costs (bills, rent) stable.";
    const bullets = [...disc]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 3)
      .map((t) => `• ${t.name}: ${formatINR(t.amount)} → aim for ${formatINR(round2(t.amount * 0.8))}`)
      .join("\n");
    return `The easiest expenses to reduce are discretionary ones:\n\n${bullets}\n\nCutting these ~20% keeps essentials untouched.`;
  }

  // Default snapshot
  return (
    `Here's your current snapshot:\n\n` +
    `• Balance: ${formatINR(ctx.balance)}\n` +
    `• Income this month: ${formatINR(ctx.month.income)}\n` +
    `• Expenses this month: ${formatINR(ctx.month.expense)}\n` +
    `• Net saved: ${formatINR(ctx.month.net)} (${ctx.month.savingsRate}%)\n` +
    `• Financial health: ${ctx.health.score}/100 (${ctx.health.grade})\n\n` +
    `Try asking: "Where am I spending the most?" or "How much can I save next month?"`
  );
}

function toDTO(m: {
  id: string;
  role: string;
  content: string;
  usedFallback: boolean;
  createdAt: Date;
}): ChatMessageDTO {
  return {
    id: m.id,
    role: m.role as "user" | "assistant",
    content: m.content,
    usedFallback: m.usedFallback,
    createdAt: m.createdAt.toISOString(),
  };
}

/** Full chat history for the user (oldest → newest). */
export async function getChatHistory(userId: string): Promise<ChatMessageDTO[]> {
  const rows = await prisma.chatMessage.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });
  return rows.map(toDTO);
}

/** Clears the user's conversation. */
export async function clearChat(userId: string): Promise<void> {
  await prisma.chatMessage.deleteMany({ where: { userId } });
}

/**
 * Answers a finance question. Builds grounded context, tries the LLM (with
 * recent history for continuity), and falls back to a deterministic composer if
 * AI is unavailable. Persists both turns and labels whether the fallback was used.
 */
export async function askMyMoney(userId: string, question: string): Promise<ChatResponseDTO> {
  const [ctx, priorHistory] = await Promise.all([
    buildFinancialContext(userId),
    prisma.chatMessage.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
  ]);

  // Persist the user's message first so history stays consistent.
  await prisma.chatMessage.create({
    data: { userId, role: "user", content: question, usedFallback: false },
  });

  let content: string;
  let usedFallback: boolean;

  if (config.ai.enabled) {
    try {
      const turns: ChatTurn[] = [
        { role: "system", content: `${SYSTEM_PROMPT}\n\n${ctx.text}` },
        ...priorHistory
          .slice(-HISTORY_TURNS)
          .map((m): ChatTurn => ({ role: m.role as "user" | "assistant", content: m.content })),
        { role: "user", content: question },
      ];
      content = await chatCompletion(turns, { temperature: 0.3, maxTokens: 600 });
      usedFallback = false;
    } catch {
      content = fallbackAnswer(question, ctx);
      usedFallback = true;
    }
  } else {
    content = fallbackAnswer(question, ctx);
    usedFallback = true;
  }

  const assistant = await prisma.chatMessage.create({
    data: { userId, role: "assistant", content, usedFallback },
  });

  return { message: toDTO(assistant), usedFallback, suggestions: SUGGESTED_QUESTIONS };
}
