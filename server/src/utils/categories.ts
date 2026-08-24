// Canonical domain constants shared across the backend (and mirrored on the client).
// Because SQLite has no native enums, these string unions are the single source
// of truth and are validated with Zod at the API boundary.

export const TRANSACTION_TYPES = ["INCOME", "EXPENSE"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const PAYMENT_METHODS = [
  "UPI",
  "Card",
  "Cash",
  "NetBanking",
  "Wallet",
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface CategoryDef {
  name: string;
  icon: string; // emoji
  color: string; // hex, used by charts
  type: "INCOME" | "EXPENSE" | "BOTH";
  sortOrder: number;
}

// The 10 canonical categories from the product brief.
export const CATEGORY_DEFS: CategoryDef[] = [
  { name: "Food", icon: "🍔", color: "#F59E0B", type: "EXPENSE", sortOrder: 1 },
  { name: "Shopping", icon: "🛍️", color: "#8B5CF6", type: "EXPENSE", sortOrder: 2 },
  { name: "Transport", icon: "🚕", color: "#22D3EE", type: "EXPENSE", sortOrder: 3 },
  { name: "Bills", icon: "🧾", color: "#EF4444", type: "EXPENSE", sortOrder: 4 },
  { name: "Entertainment", icon: "🎬", color: "#EC4899", type: "EXPENSE", sortOrder: 5 },
  { name: "Health", icon: "🏥", color: "#10B981", type: "EXPENSE", sortOrder: 6 },
  { name: "Education", icon: "📚", color: "#3B82F6", type: "EXPENSE", sortOrder: 7 },
  { name: "Salary", icon: "💰", color: "#34D399", type: "INCOME", sortOrder: 8 },
  { name: "Investment", icon: "📈", color: "#A78BFA", type: "BOTH", sortOrder: 9 },
  { name: "Other", icon: "🔖", color: "#94A3B8", type: "BOTH", sortOrder: 10 },
];

export const CATEGORY_NAMES = CATEGORY_DEFS.map((c) => c.name);

export const EXPENSE_CATEGORY_NAMES = CATEGORY_DEFS.filter(
  (c) => c.type === "EXPENSE" || c.type === "BOTH",
).map((c) => c.name);

export const INCOME_CATEGORY_NAMES = CATEGORY_DEFS.filter(
  (c) => c.type === "INCOME" || c.type === "BOTH",
).map((c) => c.name);

export function categoryMeta(name: string): CategoryDef {
  return (
    CATEGORY_DEFS.find((c) => c.name === name) ?? {
      name,
      icon: "🔖",
      color: "#94A3B8",
      type: "EXPENSE",
      sortOrder: 99,
    }
  );
}

export const INSIGHT_SEVERITIES = ["info", "success", "warning", "danger"] as const;
export type InsightSeverity = (typeof INSIGHT_SEVERITIES)[number];

export const INSIGHT_TYPES = [
  "spending",
  "saving",
  "budget",
  "positive",
  "anomaly",
] as const;
export type InsightType = (typeof INSIGHT_TYPES)[number];

// Demo account credentials (also referenced by the seed and the /auth/demo route).
export const DEMO_EMAIL = "demo@finpilot.ai";
export const DEMO_PASSWORD = "demo1234";
export const DEMO_NAME = "Aarav Sharma";
