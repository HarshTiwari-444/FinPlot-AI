import { type TooltipProps } from "recharts";
import { formatCurrency } from "../../lib/utils";

interface ChartTooltipProps extends TooltipProps<number, string> {
  currency?: string;
  /** Format values as currency (default) or a raw formatter. */
  valueFormatter?: (value: number, name?: string) => string;
}

/** Glassmorphism tooltip shared across all recharts charts. */
export function ChartTooltip({
  active,
  payload,
  label,
  currency = "INR",
  valueFormatter,
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const fmt = valueFormatter ?? ((v: number) => formatCurrency(v, currency));
  return (
    <div className="glass-strong rounded-xl border border-border px-3 py-2 shadow-card">
      {label !== undefined && (
        <p className="mb-1 text-xs font-medium text-muted-foreground">{String(label)}</p>
      )}
      <div className="space-y-0.5">
        {payload.map((entry, i) => (
          <div key={i} className="flex items-center gap-2 text-sm">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: entry.color || entry.payload?.fill }}
            />
            <span className="text-muted-foreground">{entry.name}</span>
            <span className="ml-auto font-medium tabular">
              {typeof entry.value === "number" ? fmt(entry.value, entry.name as string) : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
