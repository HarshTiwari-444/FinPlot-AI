import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  ArrowRight,
  Sparkles,
  AlertTriangle,
  type LucideIcon,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent } from "../ui/card";
import { Badge } from "../ui/badge";
import { Progress } from "../ui/progress";
import { AnimatedNumber } from "../shared/AnimatedNumber";
import { TrendBadge } from "../shared/TrendBadge";
import { Sparkline } from "../shared/Sparkline";
import { HealthRing } from "../shared/HealthRing";
import { EmptyState } from "../shared/states";
import { ChartTooltip } from "../charts/ChartTooltip";
import { useChartTheme } from "../charts/useChartTheme";
import { formatCurrency, formatCompactCurrency, cn } from "../../lib/utils";
import type { DashboardDTO, TrendPoint } from "../../types";

// ── Widget shell for the larger widgets ──────────────────────────
interface ShellProps {
  title: string;
  subtitle?: string;
  to?: string;
  linkLabel?: string;
  children: React.ReactNode;
  className?: string;
}

function WidgetShell({ title, subtitle, to, linkLabel = "View", children, className }: ShellProps) {
  return (
    <Card className={cn("flex h-full flex-col", className)}>
      <div className="flex items-start justify-between gap-3 border-b border-border/60 p-4 pb-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{title}</h3>
          {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {to && (
          <Link
            to={to}
            className="focus-ring flex shrink-0 items-center gap-1 rounded-md text-xs font-medium text-primary transition-opacity hover:opacity-80"
          >
            {linkLabel} <ArrowRight className="h-3 w-3" />
          </Link>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col p-4 pt-3">{children}</div>
    </Card>
  );
}

// ── Stat card (balance / income / expense / savings) ─────────────
interface StatCardProps {
  label: string;
  value: number;
  icon: LucideIcon;
  iconClass: string;
  trend?: number;
  invertTrend?: boolean;
  asCurrency?: boolean;
  suffix?: string;
  decimals?: number;
  spark: TrendPoint[];
  sparkColor: string;
  caption: string;
}

function StatCard({
  label,
  value,
  icon: Icon,
  iconClass,
  trend,
  invertTrend,
  asCurrency = true,
  suffix,
  decimals = 0,
  spark,
  sparkColor,
  caption,
}: StatCardProps) {
  return (
    <Card className="group h-full overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:shadow-glow">
      <CardContent className="flex h-full flex-col p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">{label}</span>
          <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", iconClass)}>
            <Icon className="h-4 w-4" />
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <AnimatedNumber
            value={value}
            asCurrency={asCurrency}
            suffix={suffix}
            decimals={decimals}
            className="font-display text-2xl font-bold tabular"
          />
        </div>
        <div className="mt-1 flex items-center gap-2">
          {trend !== undefined && <TrendBadge value={trend} invert={invertTrend} suffix={suffix === "%" ? "pts" : "%"} />}
          <span className="truncate text-[11px] text-muted-foreground">{caption}</span>
        </div>
        <div className="mt-auto -mb-1 pt-3">
          <Sparkline data={spark} color={sparkColor} height={40} gradientId={`spark-${label}`} />
        </div>
      </CardContent>
    </Card>
  );
}

// ── Individual widgets ───────────────────────────────────────────
function HealthWidget({ data }: { data: DashboardDTO }) {
  const { health } = data;
  return (
    <WidgetShell title="Financial Health" subtitle={health.grade} to="/insights" linkLabel="Details">
      <div className="flex flex-1 flex-col items-center gap-4 sm:flex-row sm:items-center">
        <HealthRing score={health.score} size={150} />
        <div className="min-w-0 flex-1 space-y-2">
          {health.factors.slice(0, 4).map((f) => {
            const pct = f.max ? (f.score / f.max) * 100 : 0;
            return (
              <div key={f.key}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="truncate text-muted-foreground">{f.label}</span>
                  <span className="tabular text-foreground">
                    {Math.round(f.score)}/{f.max}
                  </span>
                </div>
                <Progress
                  value={pct}
                  className="h-1.5"
                  indicatorClassName={
                    pct >= 75 ? "bg-success" : pct >= 45 ? "bg-primary" : "bg-warning"
                  }
                />
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-3 line-clamp-2 text-xs text-muted-foreground">{health.explanation}</p>
    </WidgetShell>
  );
}

function BalanceWidget({ data }: { data: DashboardDTO }) {
  const s = data.summary;
  return (
    <StatCard
      label="Total Balance"
      value={s.balance}
      icon={Wallet}
      iconClass="bg-primary/15 text-primary"
      trend={s.trends.netChangePct}
      spark={s.sparklines.balance}
      sparkColor="hsl(217 91% 60%)"
      caption="vs last month"
    />
  );
}

function IncomeWidget({ data }: { data: DashboardDTO }) {
  const s = data.summary;
  return (
    <StatCard
      label="Monthly Income"
      value={s.month.income}
      icon={TrendingUp}
      iconClass="bg-success/15 text-success"
      trend={s.trends.incomeChangePct}
      spark={s.sparklines.income}
      sparkColor="hsl(152 62% 47%)"
      caption="this month"
    />
  );
}

function ExpenseWidget({ data }: { data: DashboardDTO }) {
  const s = data.summary;
  return (
    <StatCard
      label="Monthly Expenses"
      value={s.month.expense}
      icon={TrendingDown}
      iconClass="bg-destructive/15 text-destructive"
      trend={s.trends.expenseChangePct}
      invertTrend
      spark={s.sparklines.expense}
      sparkColor="hsl(0 84% 63%)"
      caption="this month"
    />
  );
}

function SavingsWidget({ data }: { data: DashboardDTO }) {
  const s = data.summary;
  return (
    <StatCard
      label="Savings Rate"
      value={s.month.savingsRate}
      icon={PiggyBank}
      iconClass="bg-brand-violet/15 text-brand-violet"
      trend={s.trends.savingsRateChangePts}
      asCurrency={false}
      suffix="%"
      decimals={1}
      spark={s.sparklines.savings}
      sparkColor="hsl(258 90% 66%)"
      caption="of income saved"
    />
  );
}

function SpendingChartWidget({ data }: { data: DashboardDTO }) {
  const slices = data.spendingByCategory.slice(0, 6);
  const total = slices.reduce((sum, s) => sum + s.amount, 0);
  return (
    <WidgetShell title="Spending by category" subtitle="This month" to="/analytics">
      {slices.length === 0 ? (
        <EmptyState title="No spending yet" description="Add an expense to see the breakdown." className="flex-1 border-0 py-6" />
      ) : (
        <div className="flex flex-1 flex-col items-center gap-3 sm:flex-row">
          <div className="relative h-[150px] w-[150px] shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="amount"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={72}
                  paddingAngle={2}
                  stroke="none"
                >
                  {slices.map((s) => (
                    <Cell key={s.categoryId} fill={s.color} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip currency={data.summary.currency} />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Total</span>
              <span className="font-display text-sm font-semibold tabular">
                {formatCompactCurrency(total, data.summary.currency)}
              </span>
            </div>
          </div>
          <ul className="min-w-0 flex-1 space-y-1.5">
            {slices.map((s) => (
              <li key={s.categoryId} className="flex items-center gap-2 text-xs">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
                <span className="truncate text-muted-foreground">
                  {s.icon} {s.name}
                </span>
                <span className="ml-auto shrink-0 tabular">{s.pct.toFixed(0)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </WidgetShell>
  );
}

function BudgetsWidget({ data }: { data: DashboardDTO }) {
  const budgets = data.budgets.slice(0, 4);
  return (
    <WidgetShell title="Budgets" subtitle="Monthly limits" to="/budgets" linkLabel="Manage">
      {budgets.length === 0 ? (
        <EmptyState
          title="No budgets set"
          description="Create a budget to track category spending."
          className="flex-1 border-0 py-6"
        />
      ) : (
        <ul className="flex-1 space-y-3">
          {budgets.map((b) => (
            <li key={b.id}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="truncate">
                  {b.icon} {b.category}
                </span>
                <span className="tabular text-muted-foreground">
                  {formatCurrency(b.spent, data.summary.currency)} /{" "}
                  {formatCurrency(b.limit, data.summary.currency)}
                </span>
              </div>
              <Progress
                value={b.pct}
                indicatorClassName={
                  b.status === "exceeded"
                    ? "bg-destructive"
                    : b.status === "approaching"
                      ? "bg-warning"
                      : "bg-success"
                }
              />
            </li>
          ))}
        </ul>
      )}
    </WidgetShell>
  );
}

const INSIGHT_BADGE: Record<string, { variant: "success" | "warning" | "danger" | "info"; label: string }> = {
  spending: { variant: "info", label: "Spending" },
  saving: { variant: "success", label: "Saving" },
  budget: { variant: "warning", label: "Budget" },
  positive: { variant: "success", label: "Positive" },
  anomaly: { variant: "danger", label: "Alert" },
};

function InsightsWidget({ data }: { data: DashboardDTO }) {
  const insights = data.insightsPreview.slice(0, 3);
  return (
    <WidgetShell title="AI Insights" subtitle="Generated from your data" to="/insights">
      {insights.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No insights yet"
          description="Add transactions and we'll surface patterns."
          className="flex-1 border-0 py-6"
        />
      ) : (
        <ul className="flex-1 space-y-2.5">
          {insights.map((ins) => {
            const meta = INSIGHT_BADGE[ins.type] ?? INSIGHT_BADGE.spending;
            return (
              <li
                key={ins.id}
                className="rounded-xl border border-border/60 bg-background/40 p-3 transition-colors hover:border-border"
              >
                <div className="mb-1 flex items-center gap-2">
                  <Badge variant={meta.variant} className="shrink-0">
                    {meta.label}
                  </Badge>
                  <span className="truncate text-xs font-medium">{ins.title}</span>
                </div>
                <p className="line-clamp-2 text-xs text-muted-foreground">{ins.message}</p>
              </li>
            );
          })}
        </ul>
      )}
    </WidgetShell>
  );
}

function ForecastWidget({ data }: { data: DashboardDTO }) {
  const theme = useChartTheme();
  const fc = data.forecastPreview;
  const delta = fc.predictedBalance - fc.currentBalance;
  const points = fc.points;
  return (
    <WidgetShell
      title="Cash-flow forecast"
      subtitle={`Next ${fc.horizonDays} days · estimate`}
      to="/forecast"
    >
      <div className="mb-2 flex items-end justify-between">
        <div>
          <p className="text-[11px] text-muted-foreground">Predicted balance</p>
          <p className="font-display text-xl font-bold tabular">
            {formatCurrency(fc.predictedBalance, data.summary.currency)}
          </p>
        </div>
        <TrendBadge
          value={fc.currentBalance ? (delta / Math.abs(fc.currentBalance)) * 100 : 0}
          suffix="%"
        />
      </div>
      <div className="min-h-0 flex-1">
        {points.length === 0 ? (
          <EmptyState title="Not enough data" description="Add more history to forecast." className="border-0 py-6" />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 6, right: 4, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="fc-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={theme.primary} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={theme.primary} stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="label" hide />
              <YAxis hide domain={["auto", "auto"]} />
              <ReferenceLine y={fc.currentBalance} stroke={theme.axis} strokeDasharray="3 3" />
              <Tooltip
                content={
                  <ChartTooltip
                    currency={data.summary.currency}
                    valueFormatter={(v) => formatCurrency(v, data.summary.currency)}
                  />
                }
              />
              <Area
                type="monotone"
                dataKey="projected"
                name="Projected"
                stroke={theme.primary}
                strokeWidth={2}
                fill="url(#fc-fill)"
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </WidgetShell>
  );
}

// ── Registry ─────────────────────────────────────────────────────
type WidgetComponent = (props: { data: DashboardDTO }) => JSX.Element;

interface WidgetMeta {
  title: string;
  render: WidgetComponent;
  resizable: boolean;
}

export const WIDGET_REGISTRY: Record<string, WidgetMeta> = {
  health: { title: "Financial Health", render: HealthWidget, resizable: true },
  balance: { title: "Total Balance", render: BalanceWidget, resizable: false },
  income: { title: "Monthly Income", render: IncomeWidget, resizable: false },
  expense: { title: "Monthly Expenses", render: ExpenseWidget, resizable: false },
  savings: { title: "Savings Rate", render: SavingsWidget, resizable: false },
  "spending-chart": { title: "Spending by category", render: SpendingChartWidget, resizable: true },
  budgets: { title: "Budgets", render: BudgetsWidget, resizable: true },
  insights: { title: "AI Insights", render: InsightsWidget, resizable: true },
  forecast: { title: "Cash-flow forecast", render: ForecastWidget, resizable: true },
};

/** Small animated fade-in used when a hidden widget is restored. */
export function WidgetReveal({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2 }}
      className="h-full"
    >
      {children}
    </motion.div>
  );
}

export { AlertTriangle };
