import { useEffect, useState } from "react";
import { useTheme } from "../../context/ThemeContext";

export interface ChartTheme {
  grid: string;
  axis: string;
  text: string;
  tooltipBg: string;
  tooltipBorder: string;
  primary: string;
  violet: string;
  cyan: string;
  success: string;
  warning: string;
  danger: string;
}

function readVar(name: string): string {
  if (typeof window === "undefined") return "#888";
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v ? `hsl(${v})` : "#888";
}

function compute(): ChartTheme {
  return {
    grid: readVar("--border"),
    axis: readVar("--muted-foreground"),
    text: readVar("--foreground"),
    tooltipBg: readVar("--popover"),
    tooltipBorder: readVar("--border"),
    primary: readVar("--brand-blue"),
    violet: readVar("--brand-violet"),
    cyan: readVar("--brand-cyan"),
    success: readVar("--success"),
    warning: readVar("--warning"),
    danger: readVar("--destructive"),
  };
}

/** Resolves themeable chart colours from CSS variables, re-computing on theme change. */
export function useChartTheme(): ChartTheme {
  const { resolved } = useTheme();
  const [theme, setTheme] = useState<ChartTheme>(compute);
  useEffect(() => {
    // Defer to next frame so the .dark class swap has applied to <html>.
    const id = requestAnimationFrame(() => setTheme(compute()));
    return () => cancelAnimationFrame(id);
  }, [resolved]);
  return theme;
}
