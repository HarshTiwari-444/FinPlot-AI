import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "../../lib/utils";

interface TrendBadgeProps {
  /** Percentage or point change. Sign drives the arrow + colour. */
  value: number;
  /** When true a positive value is bad (e.g. expenses rising). */
  invert?: boolean;
  /** Suffix appended to the number, default "%". */
  suffix?: string;
  className?: string;
}

/** Compact up/down change indicator used on the summary cards. */
export function TrendBadge({ value, invert = false, suffix = "%", className }: TrendBadgeProps) {
  const rounded = Math.round(value * 10) / 10;
  const flat = rounded === 0;
  const positive = rounded > 0;
  // "good" = green. A rise in income is good; a rise in expenses is bad.
  const good = invert ? !positive : positive;
  const Icon = flat ? Minus : positive ? ArrowUpRight : ArrowDownRight;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-medium tabular",
        flat
          ? "bg-muted text-muted-foreground"
          : good
            ? "bg-success/15 text-success"
            : "bg-destructive/15 text-destructive",
        className,
      )}
    >
      <Icon className="h-3 w-3" />
      {positive ? "+" : ""}
      {rounded}
      {suffix}
    </span>
  );
}
