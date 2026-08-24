import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "framer-motion";
import { formatCurrency } from "../../lib/utils";

interface AnimatedNumberProps {
  value: number;
  /** Render the raw number (already-formatted string is returned). */
  format?: (v: number) => string;
  currency?: string;
  /** When true, formats as currency using `currency`. */
  asCurrency?: boolean;
  decimals?: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
  className?: string;
}

/**
 * Counts up to `value` on mount / whenever it changes. Honours
 * prefers-reduced-motion by snapping straight to the final value.
 */
export function AnimatedNumber({
  value,
  format,
  currency = "INR",
  asCurrency = false,
  decimals = 0,
  suffix = "",
  prefix = "",
  duration = 1,
  className,
}: AnimatedNumberProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const prev = useRef(0);

  const render = (v: number) => {
    if (format) return format(v);
    if (asCurrency) return formatCurrency(v, currency);
    return `${prefix}${v.toLocaleString("en-IN", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })}${suffix}`;
  };

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (reduce) {
      node.textContent = render(value);
      prev.current = value;
      return;
    }

    const controls = animate(prev.current, value, {
      duration,
      ease: "easeOut",
      onUpdate: (latest) => {
        node.textContent = render(latest);
      },
    });
    prev.current = value;
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reduce]);

  return <span ref={ref} className={className}>{render(value)}</span>;
}
