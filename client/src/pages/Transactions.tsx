import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ArrowUpDown,
  Receipt,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import { useAsync } from "../hooks/useAsync";
import { useToast } from "../context/ToastContext";
import { useAuth } from "../context/AuthContext";
import {
  CATEGORY_NAMES,
  categoryMeta,
  type RecentTransaction,
  type TransactionListDTO,
  type TransactionType,
} from "../types";
import { formatCurrency, formatDate, cn } from "../lib/utils";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Badge } from "../components/ui/badge";
import { Skeleton } from "../components/ui/skeleton";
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
import { TransactionForm } from "../components/transactions/TransactionForm";

const PAGE_SIZE = 12;

type SortKey = "date-desc" | "date-asc" | "amount-desc" | "amount-asc";
const SORT_LABELS: Record<SortKey, string> = {
  "date-desc": "Newest first",
  "date-asc": "Oldest first",
  "amount-desc": "Highest amount",
  "amount-asc": "Lowest amount",
};

export default function Transactions() {
  const { user } = useAuth();
  const { success, error: toastError } = useToast();
  const currency = user?.currency ?? "INR";

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [type, setType] = useState<"all" | TransactionType>("all");
  const [category, setCategory] = useState<string>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("date-desc");
  const [page, setPage] = useState(1);

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<RecentTransaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RecentTransaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Debounce the search box.
  useEffect(() => {
    const h = window.setTimeout(() => setSearch(searchInput.trim()), 400);
    return () => window.clearTimeout(h);
  }, [searchInput]);

  // Reset to page 1 whenever a filter changes.
  useEffect(() => {
    setPage(1);
  }, [search, type, category, from, to, sortKey]);

  const [sort, order] = sortKey.split("-") as ["date" | "amount", "asc" | "desc"];

  const { data, loading, error, refetch } = useAsync<TransactionListDTO>(
    (signal) =>
      api.raw<TransactionListDTO>("/transactions", {
        signal,
        query: {
          search: search || undefined,
          type: type === "all" ? undefined : type,
          category: category === "all" ? undefined : category,
          from: from || undefined,
          to: to || undefined,
          sort,
          order,
          page,
          pageSize: PAGE_SIZE,
        },
      }),
    [search, type, category, from, to, sort, order, page],
  );

  const hasFilters =
    !!search || type !== "all" || category !== "all" || !!from || !!to;

  function clearFilters() {
    setSearchInput("");
    setSearch("");
    setType("all");
    setCategory("all");
    setFrom("");
    setTo("");
  }

  function openAdd() {
    setEditTarget(null);
    setFormOpen(true);
  }

  function openEdit(txn: RecentTransaction) {
    setEditTarget(txn);
    setFormOpen(true);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.transactions.remove(deleteTarget.id);
      success("Transaction deleted");
      setDeleteTarget(null);
      refetch();
    } catch {
      toastError("Delete failed", "Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  return (
    <PageTransition>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Transactions</h1>
            <p className="text-sm text-muted-foreground">
              {total > 0 ? `${total} transaction${total === 1 ? "" : "s"}` : "Track your income and spending"}
            </p>
          </div>
          <Button variant="gradient" onClick={openAdd}>
            <Plus className="h-4 w-4" /> Add transaction
          </Button>
        </div>

        {/* Filters */}
        <div className="glass rounded-2xl p-3 shadow-card">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search descriptions…"
                className="pl-9"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:items-center">
              <Select value={type} onValueChange={(v) => setType(v as typeof type)}>
                <SelectTrigger className="lg:w-[130px]">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All types</SelectItem>
                  <SelectItem value="INCOME">Income</SelectItem>
                  <SelectItem value="EXPENSE">Expense</SelectItem>
                </SelectContent>
              </Select>

              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="lg:w-[150px]">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {CATEGORY_NAMES.map((name) => (
                    <SelectItem key={name} value={name}>
                      {categoryMeta(name).icon} {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={sortKey} onValueChange={(v) => setSortKey(v as SortKey)}>
                <SelectTrigger className="lg:w-[160px]">
                  <ArrowUpDown className="h-3.5 w-3.5 opacity-60" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
                    <SelectItem key={k} value={k}>
                      {SORT_LABELS[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex items-end gap-2">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">From</label>
                <Input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="w-[150px]" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">To</label>
                <Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="w-[150px]" />
              </div>
            </div>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="sm:mb-0.5">
                <X className="h-4 w-4" /> Clear filters
              </Button>
            )}
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={hasFilters ? "No matching transactions" : "No transactions yet"}
            description={
              hasFilters
                ? "Try adjusting your filters or search terms."
                : "Add your first transaction to start analyzing your finances."
            }
            action={
              hasFilters ? (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : (
                <Button variant="gradient" size="sm" onClick={openAdd}>
                  <Plus className="h-4 w-4" /> Add transaction
                </Button>
              )
            }
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-hidden rounded-2xl border border-border/60 md:block">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Description</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Method</th>
                    <th className="px-4 py-3 text-right font-medium">Amount</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {items.map((t) => (
                    <motion.tr
                      key={t.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="group transition-colors hover:bg-muted/30"
                    >
                      <td className="max-w-[280px] px-4 py-3">
                        <p className="truncate font-medium">{t.description}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="flex h-6 w-6 items-center justify-center rounded-md text-xs"
                            style={{ background: `${t.color}22` }}
                          >
                            {t.icon}
                          </span>
                          <span className="text-muted-foreground">{t.category}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(t.date)}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{t.paymentMethod}</Badge>
                      </td>
                      <td
                        className={cn(
                          "px-4 py-3 text-right font-semibold tabular",
                          t.type === "INCOME" ? "text-success" : "text-foreground",
                        )}
                      >
                        {t.type === "INCOME" ? "+" : "−"}
                        {formatCurrency(t.amount, currency)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                          <Button variant="ghost" size="icon-sm" onClick={() => openEdit(t)} aria-label="Edit">
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setDeleteTarget(t)}
                            aria-label="Delete"
                            className="hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="space-y-2 md:hidden">
              {items.map((t) => (
                <div key={t.id} className="glass rounded-xl p-3 shadow-card">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                        style={{ background: `${t.color}22` }}
                      >
                        {t.icon}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium">{t.description}</p>
                        <p className="text-xs text-muted-foreground">
                          {t.category} · {formatDate(t.date)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 font-semibold tabular",
                        t.type === "INCOME" ? "text-success" : "text-foreground",
                      )}
                    >
                      {t.type === "INCOME" ? "+" : "−"}
                      {formatCurrency(t.amount, currency)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <Badge variant="outline">{t.paymentMethod}</Badge>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon-sm" onClick={() => openEdit(t)} aria-label="Edit">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setDeleteTarget(t)}
                        aria-label="Delete"
                        className="hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">
                  Page {page} of {totalPages}
                </p>
                <div className="flex gap-1">
                  <Button
                    variant="outline"
                    size="icon-sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon-sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next page"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <TransactionForm
        open={formOpen}
        onOpenChange={setFormOpen}
        initial={editTarget}
        onSaved={refetch}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete transaction?"
        description={
          deleteTarget
            ? `"${deleteTarget.description}" (${formatCurrency(deleteTarget.amount, currency)}) will be permanently removed.`
            : undefined
        }
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </PageTransition>
  );
}
