import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  Sparkles,
  TrendingUp,
  PiggyBank,
  Wallet,
  AlertTriangle,
  ShieldAlert,
  Lightbulb,
  CheckCircle2,
  ArrowRight,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useAsync } from "../hooks/useAsync";
import { useAuth } from "../context/AuthContext";
import type { HealthDTO, InsightDTO, AnomalyDTO } from "../types";
import { formatCurrency, cn } from "../lib/utils";
import { Card } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Progress } from "../components/ui/progress";
import { Skeleton } from "../components/ui/skeleton";
import { HealthRing } from "../components/shared/HealthRing";
import { EmptyState, ErrorState } from "../components/shared/states";
import { PageTransition } from "../components/shared/PageTransition";

interface InsightsData {
  health: HealthDTO;
  insights: InsightDTO[];
  anomalies: AnomalyDTO[];
}

// Severity → visual treatment (colour, chip, ring).
const SEVERITY: Record<
  InsightDTO["severity"],
  { label: string; badge: "info" | "success" | "warning" | "danger"; tint: string; ring: string }
> = {
  info: { label: "Info", badge: "info", tint: "text-brand-blue", ring: "border-brand-blue/25 bg-brand-blue/5" },
  success: { label: "Positive", badge: "success", tint: "text-success", ring: "border-success/25 bg-success/5" },
  warning: { label: "Watch", badge: "warning", tint: "text-warning", ring: "border-warning/25 bg-warning/5" },
  danger: { label: "Alert", badge: "danger", tint: "text-destructive", ring: "border-destructive/25 bg-destructive/5" },
};

// Type → icon.
const TYPE_ICON: Record<InsightDTO["type"], LucideIcon> = {
  spending: TrendingUp,
  saving: PiggyBank,
  budget: Wallet,
  positive: CheckCircle2,
  anomaly: ShieldAlert,
};

// Render insights most-urgent first, keeping server order within a tier.
const SEVERITY_RANK: Record<InsightDTO["severity"], number> = { danger: 0, warning: 1, info: 2, success: 3 };

function factorPct(score: number, max: number) {
  return max > 0 ? (score / max) * 100 : 0;
}

function factorColor(ratio: number) {
  if (ratio >= 0.8) return "bg-success";
  if (ratio >= 0.5) return "bg-brand-blue";
  if (ratio >= 0.3) return "bg-warning";
  return "bg-destructive";
}

export default function Insights() {
  const { user } = useAuth();
  const currency = user?.currency ?? "INR";

  const { data, loading, error, refetch } = useAsync<InsightsData>(
    (signal) =>
      Promise.all([
        api.raw<HealthDTO>("/insights/health", { signal }),
        api.raw<InsightDTO[]>("/insights", { signal }),
        api.raw<AnomalyDTO[]>("/insights/anomalies", { signal }),
      ]).then(([health, insights, anomalies]) => ({ health, insights, anomalies })),
    [],
  );

  const sortedInsights = useMemo(
    () =>
      [...(data?.insights ?? [])].sort(
        (a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity],
      ),
    [data],
  );

  return (
    <PageTransition>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">AI Insights</h1>
          <p className="text-sm text-muted-foreground">
            Automatic observations from your real financial data — updated as you transact.
          </p>
        </div>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-56" />
            <div className="grid gap-4 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-36" />
              ))}
            </div>
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : data ? (
          <>
            {/* Financial health score (§17) */}
            <Card className="overflow-hidden p-0">
              <div className="grid gap-6 p-6 md:grid-cols-[auto_1fr] md:items-center">
                <div className="flex flex-col items-center gap-2">
                  <HealthRing score={data.health.score} size={168} />
                  <Badge
                    variant={
                      data.health.score >= 80
                        ? "success"
                        : data.health.score >= 45
                          ? "info"
                          : "warning"
                    }
                  >
                    {data.health.grade}
                  </Badge>
                </div>
                <div className="space-y-4">
                  <div>
                    <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                      Financial health score
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-foreground/90">
                      {data.health.explanation}
                    </p>
                  </div>

                  {/* Factor breakdown */}
                  <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                    {data.health.factors.map((f) => {
                      const ratio = f.max > 0 ? f.score / f.max : 0;
                      return (
                        <div key={f.key} className="space-y-1">
                          <div className="flex items-baseline justify-between text-xs">
                            <span className="font-medium">{f.label}</span>
                            <span className="tabular text-muted-foreground">
                              {Math.round(f.score)}/{f.max}
                            </span>
                          </div>
                          <Progress
                            value={factorPct(f.score, f.max)}
                            className="h-1.5"
                            indicatorClassName={factorColor(ratio)}
                          />
                          <p className="text-[11px] leading-snug text-muted-foreground">{f.detail}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Recommendations */}
              {data.health.recommendations.length > 0 && (
                <div className="border-t border-border/60 bg-muted/20 px-6 py-4">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <Lightbulb className="h-3.5 w-3.5 text-warning" /> Recommendations
                  </p>
                  <ul className="space-y-1.5">
                    {data.health.recommendations.map((r, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm">
                        <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                        <span className="text-foreground/90">{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>

            {/* Anomaly alerts (§16) */}
            {data.anomalies.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-sm font-semibold">
                    <ShieldAlert className="h-4 w-4 text-destructive" />
                    Unusual spending detected
                    <Badge variant="danger">{data.anomalies.length}</Badge>
                  </h2>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {data.anomalies.map((a) => (
                    <motion.div
                      key={a.transactionId}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      <Card className="flex items-start gap-3 border-destructive/25 bg-destructive/5 p-4">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-lg">
                          {a.icon}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate font-medium">{a.description}</p>
                            <span className="shrink-0 font-semibold tabular text-destructive">
                              {formatCurrency(a.amount, currency)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">{a.message}</p>
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            {a.category} · usual ≈ {formatCurrency(a.average, currency)} ·{" "}
                            <span className="font-medium text-destructive">{a.multiple}× higher</span>
                          </p>
                        </div>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* Insight cards (§14) */}
            <div className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Sparkles className="h-4 w-4 text-primary" /> Insights
              </h2>
              {sortedInsights.length === 0 ? (
                <EmptyState
                  icon={Sparkles}
                  title="No insights yet"
                  description="Add a few transactions and set budgets to unlock personalized insights."
                />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {sortedInsights.map((ins, i) => {
                    const sev = SEVERITY[ins.severity];
                    const Icon = TYPE_ICON[ins.type] ?? Sparkles;
                    return (
                      <motion.div
                        key={ins.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(i * 0.04, 0.3) }}
                      >
                        <Card className={cn("flex h-full flex-col gap-3 border p-5", sev.ring)}>
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={cn(
                                "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-background/60",
                                sev.tint,
                              )}
                            >
                              <Icon className="h-5 w-5" />
                            </span>
                            <div className="flex items-center gap-2">
                              {ins.category && (
                                <Badge variant="outline" className="text-muted-foreground">
                                  {ins.category}
                                </Badge>
                              )}
                              <Badge variant={sev.badge}>{sev.label}</Badge>
                            </div>
                          </div>
                          <div>
                            <h3 className="font-semibold leading-tight">{ins.title}</h3>
                            <p className="mt-1 text-sm text-muted-foreground">{ins.message}</p>
                          </div>
                          {ins.recommendation && (
                            <p className="mt-auto flex items-start gap-2 rounded-lg bg-background/50 px-3 py-2 text-xs text-foreground/90">
                              <Lightbulb className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", sev.tint)} />
                              {ins.recommendation}
                            </p>
                          )}
                        </Card>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Cross-link to Ask My Money */}
            <Card className="flex flex-col items-start justify-between gap-3 border-primary/20 bg-gradient-to-br from-brand-blue/10 to-brand-violet/10 p-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-semibold">Want to dig deeper?</p>
                  <p className="text-sm text-muted-foreground">
                    Ask FinPilot AI about any of these insights in plain language.
                  </p>
                </div>
              </div>
              <Button asChild variant="gradient">
                <Link to="/ask">
                  Ask My Money <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </Card>
          </>
        ) : null}
      </div>
    </PageTransition>
  );
}
