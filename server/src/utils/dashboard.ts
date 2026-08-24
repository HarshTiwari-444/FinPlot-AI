// Canonical dashboard widget set + layout helpers. Shared by the dashboard
// service, the preferences endpoint, and the seed so backend and client agree
// on exactly which widgets exist and how a saved layout is validated.

export interface WidgetLayout {
  id: string;
  hidden: boolean;
  span: number; // 1 = normal, 2 = wide
}

export const DASHBOARD_WIDGETS = [
  "health",
  "balance",
  "income",
  "expense",
  "savings",
  "spending-chart",
  "budgets",
  "insights",
  "forecast",
] as const;

export type WidgetId = (typeof DASHBOARD_WIDGETS)[number];

export const DEFAULT_DASHBOARD_LAYOUT: WidgetLayout[] = [
  { id: "health", hidden: false, span: 2 },
  { id: "balance", hidden: false, span: 1 },
  { id: "income", hidden: false, span: 1 },
  { id: "expense", hidden: false, span: 1 },
  { id: "savings", hidden: false, span: 1 },
  { id: "spending-chart", hidden: false, span: 2 },
  { id: "budgets", hidden: false, span: 2 },
  { id: "insights", hidden: false, span: 2 },
  { id: "forecast", hidden: false, span: 2 },
];

function defaultLayout(): WidgetLayout[] {
  return DEFAULT_DASHBOARD_LAYOUT.map((w) => ({ ...w }));
}

/**
 * Sanitizes a stored/client-provided layout against the canonical widget set:
 * drops unknown or duplicate ids, coerces span/hidden, and appends any missing
 * widgets in their default position so the layout is always complete & valid.
 * This is why a malformed or stale layout can never break the dashboard.
 */
export function normalizeLayout(input: unknown): WidgetLayout[] {
  const valid = new Set<string>(DASHBOARD_WIDGETS);
  const seen = new Set<string>();
  const out: WidgetLayout[] = [];

  if (Array.isArray(input)) {
    for (const item of input) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const id = rec.id;
      if (typeof id !== "string" || !valid.has(id) || seen.has(id)) continue;
      seen.add(id);
      out.push({
        id,
        hidden: Boolean(rec.hidden),
        span: rec.span === 2 ? 2 : 1,
      });
    }
  }

  for (const d of DEFAULT_DASHBOARD_LAYOUT) {
    if (!seen.has(d.id)) out.push({ ...d });
  }
  return out;
}

/** Parses the JSON string stored on DashboardPreference (falls back to default). */
export function parseLayout(json: string | null | undefined): WidgetLayout[] {
  if (!json) return defaultLayout();
  try {
    return normalizeLayout(JSON.parse(json));
  } catch {
    return defaultLayout();
  }
}
