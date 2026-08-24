import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TrendingUp, TrendingDown, Wallet, PiggyBank, BarChart3 } from "lucide-react";
import { api } from "../lib/api";
import { useAsync } from "../hooks/useAsync";
import { useAuth } from "../context/AuthContext";
import type { AnalyticsDTO, AnalyticsRange } from "../types";
import { formatCurrency, formatCompactCurrency, cn } from "../lib/utils";
import { Card, CardContent } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Button } from "../components/ui/button";
import { Skeleton } from "../components/ui/skeleton";
import { AnimatedNumber } from "../components/shared/AnimatedNumber";
import { EmptyState, ErrorState } from "../components/shared/states";
import { PageTransition } from "../components/shared/PageTransition";
import { ChartTooltip } from "../components/charts/ChartTooltip";
import { useChartTheme } from "../components/charts/useChartTheme";

const RANGES: { value: AnalyticsRange; label: string }[] = [
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "3m", label: "3M" },
  { value: "6m", label: "6M" },
  { value: "1y", label: "1Y" },
  { value: "custom", label: "Custom" },
];

function ChartCard({
  title,
  subtitle,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("flex flex-col p-5", className)}>
      <div className="mb-4">
        <h3 className="text-sm font-semibold">{title}</h3>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="min-h-0 flex-1">{children}</div>
    </Card>
  );
}

export default function Analytics() {
  const { user } = useAuth();
  const currency = user?.currency ?? "INR";
  const theme = useChartTheme();

  const [range, setRange] = useState<AnalyticsRange>("30d");
  const [fromInput, setFromInput] = useState("");
  const [toInput, setToInput] = useState("");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const customReady = range !== "custom" || (!!customFrom && !!customTo);

  const { data, loading, error, refetch } = useAsync<AnalyticsDTO>(
    (signal) => {
      // Skip the request entirely until a custom range has both dates — the
      // AbortError is swallowed by useAsync, and the UI shows a prompt instead.
      if (range === "custom" && (!customFrom || !customTo)) {
        return Promise.reject(new DOMException("Awaiting custom range", "AbortError"));
      }
      return api.raw<AnalyticsDTO>("/analytics", {
        signal,
        query: {
          range,
          from: range === "custom" ? customFrom : undefined,
          to: range === "custom" ? customTo : undefined,
        },
      });
    },
    [range, customFrom, customTo],
  );

  const donut = useMemo(() => data?.spendingByCategory ?? [], [data]);
  const totalSpend = useMemo(() => donut.reduce((s, c) => s + c.amount, 0), [donut]);

  const pctFormatter = (v: number) => `${v.toFixed(1)}%`;
  const currencyFormatter = (v: number) => formatCurrency(v, currency);

  const stats = data
    ? [
        {
          label: "Income",
          value: data.totals.income,
          icon: TrendingUp,
          cls: "bg-success/15 text-success",
          pct: false,
        },
        {
          label: "Expenses",
          value: data.totals.expense,
          icon: TrendingDown,
          cls: "bg-destructive/15 text-destructive",
          pct: false,
        },
        {
          label: "Net savings",
          value: data.totals.net,
          icon: Wallet,
          cls: "bg-primary/15 text-primary",
          pct: false,
        },
        {
          label: "Savings rate",
          value: data.totals.savingsRate,
          icon: PiggyBank,
          cls: "bg-brand-violet/15 text-brand-violet",
          pct: true,
        },
      ]
    : [];

  return (
    <PageTransition>
      <div className="space-y-6">
        {/* Header + range */}
        <div className="flex flex-col gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Analytics</h1>
            <p className="text-sm text-muted-foreground">
              {data?.range.label ?? "Understand where your money goes"}
            </p>
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="inline-flex flex-wrap gap-1 rounded-xl border border-border bg-background/40 p-1">
              {RANGES.map((r) => (
                <button
                  key={r.value}
                  onClick={() => setRange(r.value)}
                  className={cn(
                    "focus-ring rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                    range === r.value
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>

            {range === "custom" && (
              <div className="flex flex-wrap items-end gap-2">
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">From</label>
                  <Input
                    type="date"
                    value={fromInput}
                    max={toInput || undefined}
                    onChange={(e) => setFromInput(e.target.value)}
                    className="w-[150px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">To</label>
                  <Input
                    type="date"
                    value={toInput}
                    min={fromInput || undefined}
                    onChange={(e) => setToInput(e.target.value)}
                    className="w-[150px]"
                  />
                </div>
                <Button
                  size="sm"
                  disabled={!fromInput || !toInput}
                  onClick={() => {
                    setCustomFrom(fromInput);
                    setCustomTo(toInput);
                  }}
                >
                  Apply
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Body */}
        {range === "custom" && !customReady ? (
          <EmptyState
            icon={BarChart3}
            title="Choose a custom range"
            description="Pick a start and end date, then press Apply to see your analytics."
          />
        ) : loading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <Skeleton className="h-80" />
              <Skeleton className="h-80" />
            </div>
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : data ? (
          <>
            {/* Totals */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {stats.map((s) => (
                <Card key={s.label} className="p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">{s.label}</span>
                    <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", s.cls)}>
                      <s.icon className="h-4 w-4" />
                    </span>
                  </div>
                  <AnimatedNumber
                    value={s.value}
                    asCurrency={!s.pct}
                    suffix={s.pct ? "%" : undefined}
                    decimals={s.pct ? 1 : 0}
                    currency={currency}
                    className="mt-2 block font-display text-xl font-bold tabular"
                  />
                </Card>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              {/* Spending by category */}
              <ChartCard title="Spending by category" subtitle="Share of total expenses">
                {donut.length === 0 ? (
                  <EmptyState title="No expenses in range" className="border-0" />
                ) : (
                  <div className="flex flex-col items-center gap-4 sm:flex-row">
                    <div className="relative h-[220px] w-full max-w-[240px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={donut}
                            dataKey="amount"
                            nameKey="name"
                            innerRadius={62}
                            outerRadius={95}
                            paddingAngle={2}
                            stroke="none"
                          >
                            {donut.map((s) => (
                              <Cell key={s.categoryId} fill={s.color} />
                            ))}
                          </Pie>
                          <Tooltip content={<ChartTooltip currency={currency} />} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                          Total
                        </span>
                        <span className="font-display text-lg font-bold tabular">
                          {formatCompactCurrency(totalSpend, currency)}
                        </span>
                      </div>
                    </div>
                    <ul className="w-full flex-1 space-y-2">
                      {donut.slice(0, 6).map((s) => (
                        <li key={s.categoryId} className="flex items-center gap-2 text-sm">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ background: s.color }}
                          />
                          <span className="truncate text-muted-foreground">
                            {s.icon} {s.name}
                          </span>
                          <span className="ml-auto shrink-0 tabular">
                            {formatCurrency(s.amount, currency)}
                          </span>
                          <span className="w-10 shrink-0 text-right text-xs tabular text-muted-foreground">
                            {s.pct.toFixed(0)}%
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </ChartCard>

              {/* Income vs Expenses */}
              <ChartCard title="Income vs expenses" subtitle="Over the selected range">
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={data.incomeVsExpense} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme.grid} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: theme.axis }}
                      tickLine={false}
                      axisLine={false}
                      interval="preserveStartEnd"
                      minTickGap={20}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: theme.axis }}
                      tickLine={false}
                      axisLine={false}
                      width={48}
                      tickFormatter={(v) => formatCompactCurrency(v, currency)}
                    />
                    <Tooltip cursor={{ fill: theme.grid, opacity: 0.3 }} content={<ChartTooltip currency={currency} />} />
                    <Bar dataKey="income" name="Income" fill={theme.success} radius={[4, 4, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="expense" name="Expense" fill={theme.danger} radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              {/* Spending trend */}
              <ChartCard title="Spending trend" subtitle="Expenses over time">
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={data.monthlySpending} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="an-spend" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={theme.danger} stopOpacity={0.3} />
                        <stop offset="100%" stopColor={theme.danger} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme.grid} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: theme.axis }}
                      tickLine={false}
                      axisLine={false}
                      interval="preserveStartEnd"
                      minTickGap={20}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: theme.axis }}
                      tickLine={false}
                      axisLine={false}
                      width={48}
                      tickFormatter={(v) => formatCompactCurrency(v, currency)}
                    />
                    <Tooltip content={<ChartTooltip currency={currency} valueFormatter={currencyFormatter} />} />
                    <Area
                      type="monotone"
                      dataKey="value"
                      name="Spending"
                      stroke={theme.danger}
                      strokeWidth={2}
                      fill="url(#an-spend)"
                      dot={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>

              {/* Savings trend */}
              <ChartCard title="Savings rate trend" subtitle="Percent of income saved">
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={data.savingsTrend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme.grid} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: theme.axis }}
                      tickLine={false}
                      axisLine={false}
                      interval="preserveStartEnd"
                      minTickGap={20}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: theme.axis }}
                      tickLine={false}
                      axisLine={false}
                      width={40}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip content={<ChartTooltip valueFormatter={pctFormatter} />} />
                    <Line
                      type="monotone"
                      dataKey="savingsRate"
                      name="Savings rate"
                      stroke={theme.violet}
                      strokeWidth={2.5}
                      dot={false}
                      activeDot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>

            {/* Top categories */}
            <ChartCard title="Top spending categories" subtitle="Ranked by amount">
              {data.topCategories.length === 0 ? (
                <EmptyState title="No spending in range" className="border-0" />
              ) : (
                <ul className="space-y-3">
                  {data.topCategories.map((c, i) => (
                    <li key={c.categoryId} className="flex items-center gap-3">
                      <span className="w-5 text-center text-sm font-semibold text-muted-foreground tabular">
                        {i + 1}
                      </span>
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                        style={{ background: `${c.color}22` }}
                      >
                        {c.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="truncate text-sm font-medium">{c.name}</span>
                          <span className="text-sm font-semibold tabular">
                            {formatCurrency(c.amount, currency)}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{ width: `${c.pct}%`, background: c.color }}
                          />
                        </div>
                      </div>
                      <span className="w-12 shrink-0 text-right text-xs tabular text-muted-foreground">
                        {c.pct.toFixed(1)}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </ChartCard>
          </>
        ) : null}
      </div>
    </PageTransition>
  );
}
