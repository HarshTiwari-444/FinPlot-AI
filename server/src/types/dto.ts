// Data-transfer object shapes returned by the API. These are mirrored on the
// client (client/src/types) so the contract is explicit end-to-end.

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
  pct: number; // share of total (0-100)
  count: number;
}

export interface MonthPoint {
  key: string; // "2026-08"
  label: string; // "Aug 2026"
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
  score: number; // points earned
  max: number; // max points
  detail: string;
}

export interface HealthDTO {
  score: number; // 0-100
  grade: string; // "Excellent" | "Strong" | "Fair" | "Needs work"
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
  pct: number; // 0-100+ (can exceed 100)
  status: "ok" | "approaching" | "exceeded";
  overBy: number; // >0 only when exceeded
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
  date: string; // ISO date (yyyy-mm-dd)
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
  multiple: number; // e.g. 4.1 => "~4x higher"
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
  confidence: number; // 0-1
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
  layout: { id: string; hidden: boolean; span: number }[];
}
