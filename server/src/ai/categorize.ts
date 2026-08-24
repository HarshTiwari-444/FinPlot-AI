import { config } from "../config/env";
import { chatCompletion } from "./ai.provider";
import { round2 } from "../utils/money";
import {
  categoryMeta,
  CATEGORY_NAMES,
  EXPENSE_CATEGORY_NAMES,
  INCOME_CATEGORY_NAMES,
  type TransactionType,
} from "../utils/categories";
import type { CategorizeResult } from "../types/dto";

/**
 * Keyword lexicon tuned for Indian spending (UPI, food delivery, fintech apps).
 * Rule matching runs first and is deterministic; the LLM is only consulted when
 * the rules are uncertain, and its answer is still validated against our fixed
 * category list before we trust it.
 */
const KEYWORDS: Record<string, string[]> = {
  Food: [
    "swiggy", "zomato", "restaurant", "cafe", "dinner", "lunch", "breakfast", "food", "pizza",
    "domino", "mcdonald", "kfc", "biryani", "grocery", "bigbasket", "blinkit", "zepto",
    "instamart", "dmart", "dining", "snack", "coffee", "starbucks", "chai", "bakery", "sweet",
    "canteen", "dhaba", "eat", "meal",
  ],
  Shopping: [
    "amazon", "flipkart", "myntra", "ajio", "shopping", "clothes", "apparel", "shoes", "nike",
    "adidas", "zara", "mall", "electronics", "gadget", "mobile", "laptop", "meesho", "nykaa",
    "decathlon", "ikea", "purchase", "order",
  ],
  Transport: [
    "uber", "ola", "rapido", "fuel", "petrol", "diesel", "metro", "bus", "train", "irctc",
    "cab", "taxi", "auto", "parking", "toll", "fastag", "flight", "indigo", "vistara", "airfare",
    "commute", "ride",
  ],
  Bills: [
    "electricity", "water", "gas", "bill", "recharge", "jio", "airtel", "vodafone", "broadband",
    "wifi", "internet", "rent", "maintenance", "dth", "postpaid", "prepaid", "insurance", "emi",
    "loan", "premium", "utility",
  ],
  Entertainment: [
    "netflix", "prime", "hotstar", "spotify", "movie", "bookmyshow", "pvr", "inox", "game",
    "gaming", "concert", "subscription", "youtube", "disney", "sony", "jiocinema", "ott",
  ],
  Health: [
    "pharmacy", "medical", "hospital", "doctor", "clinic", "apollo", "medicine", "1mg",
    "pharmeasy", "gym", "fitness", "health", "dental", "practo", "cult", "lab", "diagnostic",
  ],
  Education: [
    "course", "udemy", "coursera", "book", "tuition", "school", "college", "fees", "exam",
    "udacity", "unacademy", "byju", "education", "training", "workshop", "certification",
  ],
  Salary: ["salary", "payroll", "stipend", "wage", "credited by employer", "monthly pay"],
  Investment: [
    "mutual fund", "sip", "stock", "zerodha", "groww", "upstox", "investment", "shares", "nps",
    "ppf", "dividend", "crypto", "coindcx", "etf", "bond", "fixed deposit",
  ],
};

interface Ranked {
  category: string;
  hits: number;
}

/** Ranks categories by keyword hits in the description (deterministic). */
export function ruleRank(description: string): Ranked[] {
  const d = ` ${description.toLowerCase()} `;
  const scores: Ranked[] = [];
  for (const [category, kws] of Object.entries(KEYWORDS)) {
    let hits = 0;
    for (const kw of kws) if (d.includes(kw)) hits += 1;
    if (hits > 0) scores.push({ category, hits });
  }
  return scores.sort((a, b) => b.hits - a.hits);
}

function poolFor(type: TransactionType): string[] {
  return type === "INCOME" ? INCOME_CATEGORY_NAMES : EXPENSE_CATEGORY_NAMES;
}

function toAlt(names: string[]): { category: string; icon: string }[] {
  return names.map((n) => ({ category: n, icon: categoryMeta(n).icon }));
}

/**
 * Suggests a category for a free-text description. Deterministic rules run
 * first; if they're not confident enough AND an AI key is configured, we ask
 * the model to classify — but only accept an answer that is one of our known
 * categories. The client always shows this as a *suggestion* the user can
 * override (we never auto-trust it).
 */
export async function suggestCategory(
  description: string,
  type: TransactionType = "EXPENSE",
): Promise<CategorizeResult> {
  const pool = poolFor(type);
  const ranked = ruleRank(description).filter((r) => pool.includes(r.category));

  let category = ranked[0]?.category ?? "Other";
  let confidence = ranked[0] ? Math.min(0.95, 0.6 + ranked[0].hits * 0.15) : 0;
  let source: CategorizeResult["source"] = ranked[0] ? "rule" : "fallback";

  // Consult the LLM only when rules are weak and a key is configured.
  if (config.ai.enabled && confidence < 0.75) {
    try {
      const raw = await chatCompletion(
        [
          {
            role: "system",
            content:
              `You classify a personal-finance transaction into exactly ONE category from this fixed list: ${CATEGORY_NAMES.join(", ")}. ` +
              `Respond ONLY as compact JSON: {"category":"<one label from the list>"}. No explanation.`,
          },
          { role: "user", content: `Transaction description: "${description}" (type: ${type})` },
        ],
        { json: true, temperature: 0, maxTokens: 24 },
      );
      const parsed = JSON.parse(raw) as { category?: string };
      if (parsed?.category && pool.includes(parsed.category)) {
        category = parsed.category;
        confidence = Math.max(confidence, 0.82);
        source = "ai";
      }
    } catch {
      // Silent fallback to the rule/fallback result — categorization must never fail a request.
    }
  }

  if (!pool.includes(category)) category = "Other";

  const alternatives = toAlt(
    ranked.map((r) => r.category).filter((n) => n !== category).slice(0, 3),
  );
  // Ensure the user always has at least a couple of alternatives to pick from.
  if (alternatives.length === 0) {
    alternatives.push(...toAlt(pool.filter((n) => n !== category).slice(0, 3)));
  }

  return {
    category,
    icon: categoryMeta(category).icon,
    confidence: round2(confidence),
    source,
    alternatives,
  };
}
