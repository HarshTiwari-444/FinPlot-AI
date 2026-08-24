import { useEffect, useMemo, useRef, useState } from "react";
import { Sparkles, Loader2, Wand2, Check } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../ui/dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { api, ApiError } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { cn, toDateInputValue } from "../../lib/utils";
import {
  EXPENSE_CATEGORY_NAMES,
  INCOME_CATEGORY_NAMES,
  PAYMENT_METHODS,
  categoryMeta,
  type CategorizeResult,
  type PaymentMethod,
  type RecentTransaction,
  type TransactionType,
} from "../../types";

interface TransactionFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When provided, the form edits this transaction instead of creating one. */
  initial?: RecentTransaction | null;
  onSaved: () => void;
}

interface FormState {
  type: TransactionType;
  amount: string;
  description: string;
  category: string;
  date: string;
  paymentMethod: PaymentMethod;
}

function initialState(initial?: RecentTransaction | null): FormState {
  if (initial) {
    return {
      type: initial.type,
      amount: String(initial.amount),
      description: initial.description,
      category: initial.category,
      date: toDateInputValue(initial.date),
      paymentMethod: (initial.paymentMethod as PaymentMethod) || "UPI",
    };
  }
  return {
    type: "EXPENSE",
    amount: "",
    description: "",
    category: "Food",
    date: toDateInputValue(new Date()),
    paymentMethod: "UPI",
  };
}

export function TransactionForm({ open, onOpenChange, initial, onSaved }: TransactionFormProps) {
  const { user, aiEnabled } = useAuth();
  const { success, error: toastError } = useToast();
  const isEdit = Boolean(initial);
  const aiAutoCategorize = Boolean(user?.aiAutoCategorize);

  const [form, setForm] = useState<FormState>(() => initialState(initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [suggestion, setSuggestion] = useState<CategorizeResult | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const lastQueried = useRef<string>("");

  // Reset the form each time the dialog opens (fresh add vs. edit target).
  useEffect(() => {
    if (open) {
      setForm(initialState(initial));
      setErrors({});
      setSuggestion(null);
      lastQueried.current = "";
    }
  }, [open, initial]);

  const categoryOptions = useMemo(
    () => (form.type === "INCOME" ? INCOME_CATEGORY_NAMES : EXPENSE_CATEGORY_NAMES),
    [form.type],
  );

  // Keep category valid when switching type.
  useEffect(() => {
    if (!categoryOptions.includes(form.category)) {
      setForm((f) => ({ ...f, category: categoryOptions[0] }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.type]);

  // Debounced AI auto-categorization from the description.
  useEffect(() => {
    const desc = form.description.trim();
    if (!aiEnabled || !aiAutoCategorize || desc.length < 3) {
      setSuggestion(null);
      return;
    }
    const handle = window.setTimeout(async () => {
      if (desc === lastQueried.current) return;
      lastQueried.current = desc;
      setSuggesting(true);
      try {
        const result = await api.ai.categorize(desc, form.type);
        setSuggestion(result);
      } catch {
        setSuggestion(null);
      } finally {
        setSuggesting(false);
      }
    }, 550);
    return () => window.clearTimeout(handle);
  }, [form.description, form.type, aiEnabled, aiAutoCategorize]);

  const showSuggestion =
    suggestion &&
    categoryOptions.includes(suggestion.category) &&
    suggestion.category !== form.category;

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function validate(): boolean {
    const next: Record<string, string> = {};
    const amount = Number(form.amount);
    if (!form.amount || Number.isNaN(amount) || amount <= 0) {
      next.amount = "Enter an amount greater than 0.";
    }
    if (!form.description.trim()) next.description = "Description is required.";
    if (!form.category) next.category = "Pick a category.";
    if (!form.date) next.date = "Pick a date.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    const payload = {
      type: form.type,
      amount: Number(form.amount),
      category: form.category,
      description: form.description.trim(),
      date: new Date(form.date).toISOString(),
      paymentMethod: form.paymentMethod,
    };
    try {
      if (isEdit && initial) {
        await api.transactions.update(initial.id, payload);
        success("Transaction updated");
      } else {
        await api.transactions.create(payload);
        success("Transaction added");
      }
      onOpenChange(false);
      onSaved();
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Could not save the transaction.";
      toastError("Save failed", message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit transaction" : "Add transaction"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Update the details below." : "Record income or an expense."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Type segmented control */}
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-background/40 p-1">
            {(["EXPENSE", "INCOME"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => set("type", t)}
                className={cn(
                  "focus-ring rounded-lg py-1.5 text-sm font-medium transition-colors",
                  form.type === t
                    ? t === "EXPENSE"
                      ? "bg-destructive/15 text-destructive"
                      : "bg-success/15 text-success"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t === "EXPENSE" ? "Expense" : "Income"}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="amount">Amount</Label>
              <Input
                id="amount"
                inputMode="decimal"
                placeholder="0"
                value={form.amount}
                onChange={(e) => set("amount", e.target.value.replace(/[^0-9.]/g, ""))}
                invalid={!!errors.amount}
                autoFocus
              />
              {errors.amount && <p className="text-xs text-destructive">{errors.amount}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                type="date"
                max={toDateInputValue(new Date())}
                value={form.date}
                onChange={(e) => set("date", e.target.value)}
                invalid={!!errors.date}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Description</Label>
            <div className="relative">
              <Input
                id="description"
                placeholder="e.g. Swiggy dinner"
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                invalid={!!errors.description}
                maxLength={200}
              />
              {suggesting && (
                <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
              )}
            </div>
            {errors.description && <p className="text-xs text-destructive">{errors.description}</p>}

            {/* AI suggestion chip */}
            {showSuggestion && suggestion && (
              <button
                type="button"
                onClick={() => {
                  set("category", suggestion.category);
                  setSuggestion(null);
                }}
                className="focus-ring group mt-1 flex w-full items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-left text-xs transition-colors hover:bg-primary/10"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="text-muted-foreground">AI suggests</span>
                <span className="font-medium text-foreground">
                  {suggestion.icon} {suggestion.category}
                </span>
                {suggestion.source === "ai" && (
                  <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] text-primary">
                    AI
                  </span>
                )}
                <span className="ml-auto inline-flex items-center gap-1 font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
                  <Wand2 className="h-3 w-3" /> Apply
                </span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={(v) => set("category", v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categoryOptions.map((name) => {
                    const meta = categoryMeta(name);
                    return (
                      <SelectItem key={name} value={name}>
                        {meta.icon} {name}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Payment method</Label>
              <Select
                value={form.paymentMethod}
                onValueChange={(v) => set("paymentMethod", v as PaymentMethod)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="gradient" loading={submitting}>
              <Check className="h-4 w-4" />
              {isEdit ? "Save changes" : "Add transaction"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
