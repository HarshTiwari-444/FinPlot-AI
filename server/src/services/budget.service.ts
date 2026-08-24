import { prisma } from "../lib/prisma";
import { fetchTransactions, categoryBreakdown } from "./finance.service";
import { round2, startOfMonth, endOfMonth } from "../utils/money";
import { badRequest, notFound } from "../utils/httpError";
import type { BudgetProgress } from "../types/dto";

const APPROACHING_THRESHOLD = 80; // percent

async function resolveCategoryId(name: string): Promise<string> {
  const cat = await prisma.category.findUnique({ where: { name } });
  if (!cat) throw badRequest(`Unknown category: ${name}`, "UNKNOWN_CATEGORY");
  return cat.id;
}

/** Current-month budget progress computed from real transactions. */
export async function getBudgetProgress(userId: string): Promise<BudgetProgress[]> {
  const now = new Date();
  const [budgets, monthTxns] = await Promise.all([
    prisma.budget.findMany({ where: { userId }, include: { category: true } }),
    fetchTransactions(userId, { from: startOfMonth(now), to: endOfMonth(now), type: "EXPENSE" }),
  ]);

  const spentByCat = new Map(categoryBreakdown(monthTxns, "EXPENSE").map((c) => [c.categoryId, c.amount]));

  return budgets
    .map((b): BudgetProgress => {
      const spent = round2(spentByCat.get(b.categoryId) ?? 0);
      const pct = b.amount > 0 ? round2((spent / b.amount) * 100) : 0;
      const overBy = spent > b.amount ? round2(spent - b.amount) : 0;
      const status: BudgetProgress["status"] =
        spent > b.amount ? "exceeded" : pct >= APPROACHING_THRESHOLD ? "approaching" : "ok";
      return {
        id: b.id,
        categoryId: b.categoryId,
        category: b.category.name,
        icon: b.category.icon,
        color: b.category.color,
        limit: round2(b.amount),
        spent,
        remaining: round2(b.amount - spent),
        pct,
        status,
        overBy,
      };
    })
    .sort((a, b) => b.pct - a.pct);
}

/**
 * Creates or updates a monthly budget for a category (one budget per category
 * per user, enforced by the @@unique([userId, categoryId]) constraint).
 */
export async function upsertBudget(
  userId: string,
  input: { category: string; amount: number },
): Promise<BudgetProgress[]> {
  const categoryId = await resolveCategoryId(input.category);
  await prisma.budget.upsert({
    where: { userId_categoryId: { userId, categoryId } },
    update: { amount: input.amount },
    create: { userId, categoryId, amount: input.amount, period: "MONTHLY" },
  });
  return getBudgetProgress(userId);
}

export async function deleteBudget(userId: string, id: string): Promise<BudgetProgress[]> {
  const existing = await prisma.budget.findFirst({ where: { id, userId } });
  if (!existing) throw notFound("Budget not found.");
  await prisma.budget.delete({ where: { id } });
  return getBudgetProgress(userId);
}
