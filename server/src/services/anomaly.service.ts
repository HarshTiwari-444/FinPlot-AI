import { fetchTransactions } from "./finance.service";
import { round2, addDays, formatINR } from "../utils/money";
import type { AnomalyDTO } from "../types/dto";

const BASELINE_DAYS = 90;
const RECENT_DAYS = 30;
const MIN_HISTORY = 4; // need enough history in a category for a meaningful baseline
const MULTIPLE_THRESHOLD = 2.5; // flag when a txn is >= 2.5x the category's usual spend

/**
 * Flags unusually large expenses. For each category we build a baseline from
 * the trailing window, then compare each recent transaction against the mean of
 * the *other* transactions in that category (so the outlier doesn't inflate its
 * own baseline).
 */
export async function getAnomalies(userId: string): Promise<AnomalyDTO[]> {
  const now = new Date();
  const txns = await fetchTransactions(userId, {
    from: addDays(now, -BASELINE_DAYS),
    to: now,
    type: "EXPENSE",
  });

  // Group amounts by category.
  const byCat = new Map<string, { amounts: number[]; icon: string; name: string }>();
  for (const t of txns) {
    const g = byCat.get(t.categoryId) ?? { amounts: [], icon: t.category.icon, name: t.category.name };
    g.amounts.push(t.amount);
    byCat.set(t.categoryId, g);
  }

  const recentCutoff = addDays(now, -RECENT_DAYS);
  const anomalies: AnomalyDTO[] = [];

  for (const t of txns) {
    if (t.date < recentCutoff) continue;
    const g = byCat.get(t.categoryId);
    if (!g || g.amounts.length < MIN_HISTORY) continue;

    const sumOthers = g.amounts.reduce((a, b) => a + b, 0) - t.amount;
    const meanOthers = round2(sumOthers / (g.amounts.length - 1));
    if (meanOthers <= 0) continue;

    const multiple = round2(t.amount / meanOthers);
    if (multiple >= MULTIPLE_THRESHOLD) {
      anomalies.push({
        transactionId: t.id,
        category: g.name,
        icon: g.icon,
        amount: round2(t.amount),
        date: t.date.toISOString(),
        description: t.description,
        average: meanOthers,
        multiple,
        message: `Your ${g.name.toLowerCase()} spend of ${formatINR(t.amount)} is about ${multiple}× your recent average of ${formatINR(meanOthers)}.`,
      });
    }
  }

  return anomalies.sort((a, b) => b.multiple - a.multiple).slice(0, 10);
}
