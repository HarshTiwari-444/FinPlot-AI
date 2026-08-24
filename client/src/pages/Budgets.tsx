import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Plus, Pencil, Trash2, Wallet, AlertTriangle, Check } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAsync } from "../hooks/useAsync";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  EXPENSE_CATEGORY_NAMES,
  categoryMeta,
  type BudgetProgress,
} from "../types";
import { formatCurrency, cn } from "../lib/utils";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import { Progress } from "../components/ui/progress";
import { Skeleton } from "../components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { EmptyState, ErrorState } from "../components/shared/states";
import { PageTransition } from "../components/shared/PageTransition";
import { ConfirmDialog } from "../components/shared/ConfirmDialog";

const STATUS_BADGE: Record<BudgetProgress["status"], { variant: "success" | "warning" | "danger"; label: string }> = {
  ok: { variant: "success", label: "On track" },
  approaching: { variant: "warning", label: "Approaching" },
  exceeded: { variant: "danger", label: "Exceeded" },
};

// ── Budget create/edit dialog ────────────────────────────────────
function BudgetDialog({
  open,
  onOpenChange,
  editing,
  usedCategories,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: BudgetProgress | null;
  usedCategories: string[];
  onSaved: (list: BudgetProgress[]) => void;
}) {
  const { success, error: toastError } = useToast();
  const isEdit = Boolean(editing);

  const available = useMemo(
    () => EXPENSE_CATEGORY_NAMES.filter((c) => !usedCategories.includes(c)),
    [usedCategories],
  );

  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Sync fields when the dialog target changes.
  useEffect(() => {
    if (open) {
      setCategory(editing ? editing.category : available[0] ?? "");
      setAmount(editing ? String(editing.limit) : "");
      setErr(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!category) return setErr("Pick a category.");
    if (!amount || Number.isNaN(value) || value <= 0) return setErr("Enter an amount greater than 0.");
    setSaving(true);
    try {
      const list = await api.budgets.upsert({ category, amount: value });
      success(isEdit ? "Budget updated" : "Budget created");
      onSaved(list);
      onOpenChange(false);
    } catch (e2) {
      toastError("Save failed", e2 instanceof ApiError ? e2.message : "Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const noneAvailable = !isEdit && available.length === 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit budget" : "Create budget"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Adjust the monthly limit." : "Set a monthly spending limit for a category."}
          </DialogDescription>
        </DialogHeader>
        {noneAvailable ? (
          <p className="text-sm text-muted-foreground">
            You already have a budget for every expense category. Edit an existing one instead.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={category} onValueChange={setCategory} disabled={isEdit}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose category" />
                </SelectTrigger>
                <SelectContent>
                  {(isEdit ? [editing!.category] : available).map((name) => (
                    <SelectItem key={name} value={name}>
                      {categoryMeta(name).icon} {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="budget-amount">Monthly limit</Label>
              <Input
                id="budget-amount"
                inputMode="decimal"
                placeholder="5000"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
                invalid={!!err}
                autoFocus
              />
              {err && <p className="text-xs text-destructive">{err}</p>}
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="gradient" loading={saving}>
                <Check className="h-4 w-4" /> {isEdit ? "Save" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function Budgets() {
  const { user } = useAuth();
  const { success, error: toastError } = useToast();
  const currency = user?.currency ?? "INR";

  const { data, loading, error, refetch, setData } = useAsync<BudgetProgress[]>(
    (signal) => api.raw<BudgetProgress[]>("/budgets", { signal }),
    [],
  );

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<BudgetProgress | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BudgetProgress | null>(null);
  const [deleting, setDeleting] = useState(false);

  const budgets = data ?? [];
  const usedCategories = budgets.map((b) => b.category);

  const totals = useMemo(() => {
    const limit = budgets.reduce((s, b) => s + b.limit, 0);
    const spent = budgets.reduce((s, b) => s + b.spent, 0);
    return { limit, spent, remaining: limit - spent, pct: limit > 0 ? (spent / limit) * 100 : 0 };
  }, [budgets]);

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }
  function openEdit(b: BudgetProgress) {
    setEditing(b);
    setDialogOpen(true);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const list = await api.budgets.remove(deleteTarget.id);
      setData(list);
      success("Budget deleted");
      setDeleteTarget(null);
    } catch {
      toastError("Delete failed", "Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <PageTransition>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Budgets</h1>
            <p className="text-sm text-muted-foreground">Monthly limits, tracked from real spending.</p>
          </div>
          <Button variant="gradient" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Create budget
          </Button>
        </div>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-28" />
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-40" />
              ))}
            </div>
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : budgets.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No budgets set"
            description="Create a budget to track category spending and get alerts before you overspend."
            action={
              <Button variant="gradient" size="sm" onClick={openCreate}>
                <Plus className="h-4 w-4" /> Create your first budget
              </Button>
            }
          />
        ) : (
          <>
            {/* Overview */}
            <Card className="p-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Total budgeted this month</p>
                  <p className="mt-1 font-display text-2xl font-bold tabular">
                    {formatCurrency(totals.spent, currency)}{" "}
                    <span className="text-base font-medium text-muted-foreground">
                      / {formatCurrency(totals.limit, currency)}
                    </span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium text-muted-foreground">Remaining</p>
                  <p
                    className={cn(
                      "mt-1 font-display text-xl font-bold tabular",
                      totals.remaining < 0 ? "text-destructive" : "text-success",
                    )}
                  >
                    {formatCurrency(totals.remaining, currency)}
                  </p>
                </div>
              </div>
              <Progress
                value={totals.pct}
                className="mt-4 h-2.5"
                indicatorClassName={
                  totals.pct > 100 ? "bg-destructive" : totals.pct >= 80 ? "bg-warning" : "bg-success"
                }
              />
            </Card>

            {/* Budget cards */}
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {budgets.map((b) => {
                const badge = STATUS_BADGE[b.status];
                return (
                  <motion.div
                    key={b.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <Card className="group flex h-full flex-col p-5">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="flex h-10 w-10 items-center justify-center rounded-xl text-lg"
                            style={{ background: `${b.color}22` }}
                          >
                            {b.icon}
                          </span>
                          <div>
                            <p className="font-semibold">{b.category}</p>
                            <Badge variant={badge.variant}>{badge.label}</Badge>
                          </div>
                        </div>
                        <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                          <Button variant="ghost" size="icon-sm" onClick={() => openEdit(b)} aria-label="Edit">
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setDeleteTarget(b)}
                            aria-label="Delete"
                            className="hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="mb-1.5 flex items-baseline justify-between text-sm">
                          <span className="font-semibold tabular">
                            {formatCurrency(b.spent, currency)}
                          </span>
                          <span className="text-muted-foreground tabular">
                            of {formatCurrency(b.limit, currency)}
                          </span>
                        </div>
                        <Progress
                          value={Math.min(100, b.pct)}
                          indicatorClassName={
                            b.status === "exceeded"
                              ? "bg-destructive"
                              : b.status === "approaching"
                                ? "bg-warning"
                                : "bg-success"
                          }
                        />
                        <div className="mt-1.5 flex items-center justify-between text-xs">
                          <span className="tabular text-muted-foreground">{b.pct.toFixed(0)}% used</span>
                          <span
                            className={cn(
                              "tabular",
                              b.remaining < 0 ? "text-destructive" : "text-muted-foreground",
                            )}
                          >
                            {b.remaining >= 0
                              ? `${formatCurrency(b.remaining, currency)} left`
                              : `${formatCurrency(Math.abs(b.remaining), currency)} over`}
                          </span>
                        </div>
                      </div>

                      {/* Warnings (brief §12) */}
                      {b.status === "approaching" && (
                        <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-warning/10 px-3 py-2 text-xs text-warning">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          You're close to your {b.category} budget.
                        </p>
                      )}
                      {b.status === "exceeded" && (
                        <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          {b.category} budget exceeded by {formatCurrency(b.overBy, currency)}.
                        </p>
                      )}
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          </>
        )}
      </div>

      <BudgetDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editing={editing}
        usedCategories={usedCategories}
        onSaved={(list) => setData(list)}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete budget?"
        description={deleteTarget ? `The ${deleteTarget.category} budget will be removed.` : undefined}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </PageTransition>
  );
}
