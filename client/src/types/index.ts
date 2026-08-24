// Client mirror of the server DTO contract (server/src/types/dto.ts) plus the
// shared domain constants. Keeping these in one place makes the API contract
// explicit end-to-end.

// ── Domain constants ─────────────────────────────────────────────
export const TRANSACTION_TYPES = ["INCOME", "EXPENSE"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const PAYMENT_METHODS = ["UPI", "Card", "Cash", "NetBanking", "Wallet"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface CategoryDef {
  name: string;
  icon: string;
  color: string;
  type: "INCOME" | "EXPENSE" | "BOTH";
  sortOrder: number;
}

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

// ── DTOs (mirror of server) ──────────────────────────────────────
export interface TrendPoint {
  label: string;
  value: number;
}

export interface CategorySlice {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  amount: number;
  pct: number;
  count: number;
}

export interface MonthPoint {
  key: string;
  label: string;
  income: number;
  expense: number;
  net: number;
}

export interface SummaryDTO {
  currency: string;
  balance: number;
  month: { income: number; expense: number; net: number; savingsRate: number };
  previousMonth: { income: number; expense: number; net: number; savingsRate: number };
  trends: {
    incomeChangePct: number;
    expenseChangePct: number;
    netChangePct: number;
    savingsRateChangePts: number;
  };
  sparklines: {
    balance: TrendPoint[];
    income: TrendPoint[];
    expense: TrendPoint[];
    savings: TrendPoint[];
  };
}

export interface HealthFactor {
  key: string;
  label: string;
  score: number;
  max: number;
  detail: string;
}

export interface HealthDTO {
  score: number;
  grade: string;
  factors: HealthFactor[];
  explanation: string;
  recommendations: string[];
}

export interface BudgetProgress {
  id: string;
  categoryId: string;
  category: string;
  icon: string;
  color: string;
  limit: number;
  spent: number;
  remaining: number;
  pct: number;
  status: "ok" | "approaching" | "exceeded";
  overBy: number;
}

export interface AnalyticsDTO {
  range: { from: string; to: string; label: string };
  totals: { income: number; expense: number; net: number; savingsRate: number };
  spendingByCategory: CategorySlice[];
  incomeVsExpense: { label: string; income: number; expense: number }[];
  monthlySpending: TrendPoint[];
  savingsTrend: { label: string; savingsRate: number; net: number }[];
  topCategories: CategorySlice[];
}

export interface ForecastPoint {
  date: string;
  label: string;
  projected: number;
  lower: number;
  upper: number;
  isHistory: boolean;
}

export interface ForecastDTO {
  horizonDays: number;
  method: string;
  disclaimer: string;
  currentBalance: number;
  expectedIncome: number;
  expectedExpense: number;
  predictedBalance: number;
  avgDailyNet: number;
  confidence: "low" | "medium" | "high";
  basedOnDays: number;
  points: ForecastPoint[];
}

export interface InsightDTO {
  id: string;
  type: "spending" | "saving" | "budget" | "positive" | "anomaly";
  severity: "info" | "success" | "warning" | "danger";
  title: string;
  message: string;
  recommendation?: string | null;
  category?: string | null;
  metric?: number | null;
  createdAt?: string;
}

export interface AnomalyDTO {
  transactionId: string;
  category: string;
  icon: string;
  amount: number;
  date: string;
  description: string;
  average: number;
  multiple: number;
  message: string;
}

export interface RecentTransaction {
  id: string;
  type: "INCOME" | "EXPENSE";
  amount: number;
  description: string;
  date: string;
  paymentMethod: string;
  category: string;
  icon: string;
  color: string;
}

export interface TransactionListDTO {
  items: RecentTransaction[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CategoryDTO {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: "INCOME" | "EXPENSE" | "BOTH";
  sortOrder: number;
}

export interface UserDTO {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  currency: string;
  theme: string;
  notifyBudgetAlerts: boolean;
  notifyAnomalies: boolean;
  aiAutoCategorize: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: UserDTO;
}

export interface CategorizeResult {
  category: string;
  icon: string;
  confidence: number;
  source: "rule" | "ai" | "fallback";
  alternatives: { category: string; icon: string }[];
}

export interface ChatMessageDTO {
  id: string;
  role: "user" | "assistant";
  content: string;
  usedFallback: boolean;
  createdAt: string;
}

export interface ChatResponseDTO {
  message: ChatMessageDTO;
  usedFallback: boolean;
  suggestions: string[];
}

export interface WidgetLayout {
  id: string;
  hidden: boolean;
  span: number;
}

export interface DashboardDTO {
  summary: SummaryDTO;
  health: HealthDTO;
  budgets: BudgetProgress[];
  spendingByCategory: CategorySlice[];
  monthlySeries: MonthPoint[];
  insightsPreview: InsightDTO[];
  forecastPreview: {
    currentBalance: number;
    predictedBalance: number;
    horizonDays: number;
    points: ForecastPoint[];
  };
  recentTransactions: RecentTransaction[];
  anomaliesCount: number;
  layout: WidgetLayout[];
}

// ── Request payloads ─────────────────────────────────────────────
export interface TransactionInput {
  type: TransactionType;
  amount: number;
  category: string;
  description: string;
  date: string;
  paymentMethod: PaymentMethod;
}

export type AnalyticsRange = "7d" | "30d" | "3m" | "6m" | "1y" | "custom";
export type ForecastHorizon = 7 | 30 | 90;
