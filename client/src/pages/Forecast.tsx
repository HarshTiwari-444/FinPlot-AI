import { useMemo, useState } from "react";
import {
  Area,
  ComposedChart,
  CartesianGrid,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Target,
  ArrowRight,
  ArrowDown,
  Info,
  LineChart as LineChartIcon,
} from "lucide-react";
import { api } from "../lib/api";
import { useAsync } from "../hooks/useAsync";
import { useAuth } from "../context/AuthContext";
import type { ForecastDTO, ForecastHorizon } from "../types";
import { formatCurrency, formatCompactCurrency, cn } from "../lib/utils";
import { Card } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Skeleton } from "../components/ui/skeleton";
import { AnimatedNumber } from "../components/shared/AnimatedNumber";
import { EmptyState, ErrorState } from "../components/shared/states";
import { PageTransition } from "../components/shared/PageTransition";
import { ChartTooltip } from "../components/charts/ChartTooltip";
import { useChartTheme } from "../components/charts/useChartTheme";

const HORIZONS: { value: ForecastHorizon; label: string }[] = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
];

const CONFIDENCE_BADGE: Record<ForecastDTO["confidence"], { variant: "success" | "warning" | "info"; label: string }> = {
  high: { variant: "success", label: "High confidence" },
  medium: { variant: "info", label: "Medium confidence" },
  low: { variant: "warning", label: "Low confidence" },
};

// Chart tooltip that shows the projected value plus the band when present.
function ForecastTooltip({ active, payload, label, currency }: any) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0]?.payload as
    | { projected: number; lower: number; upper: number; isHistory: boolean }
    | undefined;
  if (!p) return null;
  return (
    <div className="glass-strong rounded-xl border border-border px-3 py-2 shadow-card">
      <p className="mb-1 text-xs font-medium text-muted-foreground">
        {String(label)} · {p.isHistory ? "Actual" : "Projected"}
      </p>
      <p className="text-sm font-semibold tabular">{formatCurrency(p.projected, currency)}</p>
      {!p.isHistory && p.upper !== p.lower && (
        <p className="mt-0.5 text-[11px] tabular text-muted-foreground">
          Range {formatCurrency(p.lower, currency)} – {formatCurrency(p.upper, currency)}
        </p>
      )}
    </div>
  );
}

export default function Forecast() {
  const { user } = useAuth();
  const currency = user?.currency ?? "INR";
  const theme = useChartTheme();
  const [horizon, setHorizon] = useState<ForecastHorizon>(30);

  const { data, loading, error, refetch } = useAsync<ForecastDTO>(
    (signal) => api.raw<ForecastDTO>("/forecast", { signal, query: { horizon } }),
    [horizon],
  );

  // Attach a [lower, upper] tuple so recharts can shade the confidence band.
  const chartData = useMemo(
    () =>
      (data?.points ?? []).map((p) => ({
        ...p,
        range: [p.lower, p.upper] as [number, number],
      })),
    [data],
  );

  // Boundary marker between actual history and the projection.
  const todayLabel = useMemo(() => {
    const hist = data?.points.filter((p) => p.isHistory) ?? [];
    return hist.length > 0 ? hist[hist.length - 1].label : undefined;
  }, [data]);

  const netPositive = (data?.avgDailyNet ?? 0) >= 0;
  const noData =
    !!data &&
    data.expectedIncome === 0 &&
    data.expectedExpense === 0 &&
    data.currentBalance === 0;

  const flow = data
    ? [
        { label: "Current balance", value: data.currentBalance, icon: Wallet, tint: "bg-primary/15 text-primary", op: "" },
        { label: "Expected income", value: data.expectedIncome, icon: TrendingUp, tint: "bg-success/15 text-success", op: "+" },
        { label: "Expected expenses", value: data.expectedExpense, icon: TrendingDown, tint: "bg-destructive/15 text-destructive", op: "−" },
        { label: "Predicted balance", value: data.predictedBalance, icon: Target, tint: "bg-brand-violet/15 text-brand-violet", op: "=" },
      ]
    : [];

  return (
    <PageTransition>
      <div className="space-y-6">
        {/* Header + horizon */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Cash-flow Forecast</h1>
            <p className="text-sm text-muted-foreground">
              A transparent statistical estimate of where your balance is heading.
            </p>
          </div>
          <div className="inline-flex gap-1 rounded-xl border border-border bg-background/40 p-1">
            {HORIZONS.map((h) => (
              <button
                key={h.value}
                onClick={() => setHorizon(h.value)}
                className={cn(
                  "focus-ring rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                  horizon === h.value
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {h.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-32" />
            <Skeleton className="h-[360px]" />
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : noData ? (
          <EmptyState
            icon={LineChartIcon}
            title="Not enough data to forecast"
            description="Add income and expense transactions so FinPilot can project your cash flow."
          />
        ) : data ? (
          <>
            {/* Flow (§15): balance → +income → −expenses → =predicted */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {flow.map((f, i) => (
                <div key={f.label} className="relative">
                  <Card className="h-full p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-muted-foreground">{f.label}</span>
                      <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", f.tint)}>
                        <f.icon className="h-4 w-4" />
                      </span>
                    </div>
                    <AnimatedNumber
                      value={f.value}
                      asCurrency
                      currency={currency}
                      className={cn(
                        "mt-2 block font-display text-xl font-bold tabular",
                        i === 3 && (netPositive ? "text-success" : "text-destructive"),
                      )}
                    />
                    {i === 3 && (
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        over next {data.horizonDays} days
                      </p>
                    )}
                  </Card>
                  {/* Connector between cards */}
                  {i < flow.length - 1 && (
                    <>
                      <span className="absolute -right-2.5 top-1/2 z-10 hidden -translate-y-1/2 items-center justify-center xl:flex">
                        <span className="grid h-5 w-5 place-items-center rounded-full border border-border bg-card text-[11px] font-bold text-muted-foreground">
                          {f.op ? flow[i + 1].op : <ArrowRight className="h-3 w-3" />}
                        </span>
                      </span>
                      <span className="my-1 flex justify-center xl:hidden">
                        <span className="grid h-5 w-5 place-items-center rounded-full border border-border bg-card text-[11px] font-bold text-muted-foreground">
                          {flow[i + 1].op || <ArrowDown className="h-3 w-3" />}
                        </span>
                      </span>
                    </>
                  )}
                </div>
              ))}
            </div>

            {/* Forecast chart */}
            <Card className="p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">Projected balance</h3>
                  <p className="text-xs text-muted-foreground">
                    Actual history, then a {data.horizonDays}-day projection with a ±1σ range band.
                  </p>
                </div>
                <Badge variant={CONFIDENCE_BADGE[data.confidence].variant}>
                  {CONFIDENCE_BADGE[data.confidence].label}
                </Badge>
              </div>

              <ResponsiveContainer width="100%" height={320}>
                <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="fc-band" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={theme.primary} stopOpacity={0.22} />
                      <stop offset="100%" stopColor={theme.primary} stopOpacity={0.04} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme.grid} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: theme.axis }}
                    tickLine={false}
                    axisLine={false}
                    interval="preserveStartEnd"
                    minTickGap={28}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: theme.axis }}
                    tickLine={false}
                    axisLine={false}
                    width={52}
                    tickFormatter={(v) => formatCompactCurrency(v, currency)}
                  />
                  <Tooltip content={<ForecastTooltip currency={currency} />} />
                  {/* Confidence band (zero-width across history, widens into the future) */}
                  <Area
                    dataKey="range"
                    stroke="none"
                    fill="url(#fc-band)"
                    isAnimationActive={false}
                    activeDot={false}
                    legendType="none"
                  />
                  {/* Central projected line */}
                  <Line
                    type="monotone"
                    dataKey="projected"
                    name="Balance"
                    stroke={theme.primary}
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 4 }}
                  />
                  {todayLabel && (
                    <ReferenceLine
                      x={todayLabel}
                      stroke={theme.axis}
                      strokeDasharray="4 4"
                      label={{ value: "Today", position: "insideTopRight", fontSize: 10, fill: theme.axis }}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </Card>

            {/* Method + disclaimer (transparency, no fabricated accuracy) */}
            <Card className="flex items-start gap-3 border-border/60 bg-muted/20 p-4">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" />
              <div className="space-y-1 text-xs text-muted-foreground">
                <p>
                  <span className="font-medium text-foreground">How this works:</span> {data.method}
                </p>
                <p>{data.disclaimer}</p>
              </div>
            </Card>
          </>
        ) : null}
      </div>
    </PageTransition>
  );
}
