import type {
  AnalyticsDTO,
  AnalyticsRange,
  AnomalyDTO,
  AuthResponse,
  CategorizeResult,
  CategoryDTO,
  ChatMessageDTO,
  ChatResponseDTO,
  DashboardDTO,
  ForecastDTO,
  ForecastHorizon,
  HealthDTO,
  InsightDTO,
  BudgetProgress,
  TransactionInput,
  TransactionListDTO,
  UserDTO,
  WidgetLayout,
} from "../types";

// In dev the app calls "/api" and Vite proxies to the backend. For a production
// build served from a different origin, set VITE_API_URL (see client/.env.example).
const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") || "/api";
const TOKEN_KEY = "finpilot.token";

// ── Token store (JWT persisted in localStorage) ──────────────────
export const tokenStore = {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token: string) {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* ignore quota / privacy-mode errors */
    }
  },
  clear() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  },
};

/** Structured error thrown by the API layer so UIs can branch on status/code. */
export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;
  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

function withQuery(path: string, query?: Query) {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

interface RequestOpts {
  method?: string;
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
}

// Fired when a request is rejected as unauthenticated so the app can log out.
type UnauthorizedHandler = () => void;
let onUnauthorized: UnauthorizedHandler | null = null;
export function setUnauthorizedHandler(fn: UnauthorizedHandler | null) {
  onUnauthorized = fn;
}

async function request<T>(path: string, opts: RequestOpts = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }

  let res: Response;
  try {
    res = await fetch(withQuery(BASE + path, opts.query), {
      method: opts.method ?? "GET",
      headers,
      body,
      signal: opts.signal,
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new ApiError("Network error — is the API running?", 0, "NETWORK");
  }

  // 204 No Content
  if (res.status === 204) return undefined as T;

  let payload: any = null;
  const text = await res.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { message: text };
    }
  }

  if (!res.ok) {
    const message =
      payload?.error?.message || payload?.message || res.statusText || "Request failed";
    const code = payload?.error?.code || payload?.code;
    if (res.status === 401) {
      // Token invalid/expired — let the app tear down the session.
      onUnauthorized?.();
    }
    throw new ApiError(message, res.status, code, payload?.error?.details ?? payload?.details);
  }

  return (payload?.data ?? payload) as T;
}

// ── Typed API surface ────────────────────────────────────────────
export const api = {
  raw: request,

  health: () => request<{ ok: boolean; aiEnabled: boolean; time: string }>("/health"),

  auth: {
    register: (input: { name: string; email: string; password: string }) =>
      request<AuthResponse>("/auth/register", { method: "POST", body: input }),
    login: (input: { email: string; password: string }) =>
      request<AuthResponse>("/auth/login", { method: "POST", body: input }),
    demo: () => request<AuthResponse>("/auth/demo", { method: "POST" }),
    logout: () => request<void>("/auth/logout", { method: "POST" }),
    me: () => request<{ user: UserDTO; aiEnabled: boolean }>("/auth/me"),
  },

  dashboard: {
    get: () => request<DashboardDTO>("/dashboard"),
  },

  transactions: {
    list: (query?: Query) => request<TransactionListDTO>("/transactions", { query }),
    create: (input: TransactionInput) =>
      request<{ id: string }>("/transactions", { method: "POST", body: input }),
    update: (id: string, input: Partial<TransactionInput>) =>
      request<{ id: string }>(`/transactions/${id}`, { method: "PUT", body: input }),
    remove: (id: string) => request<void>(`/transactions/${id}`, { method: "DELETE" }),
  },

  analytics: {
    get: (range: AnalyticsRange, from?: string, to?: string) =>
      request<AnalyticsDTO>("/analytics", { query: { range, from, to } }),
  },

  budgets: {
    list: () => request<BudgetProgress[]>("/budgets"),
    upsert: (input: { category: string; amount: number }) =>
      request<BudgetProgress[]>("/budgets", { method: "POST", body: input }),
    remove: (id: string) => request<BudgetProgress[]>(`/budgets/${id}`, { method: "DELETE" }),
  },

  insights: {
    list: () => request<InsightDTO[]>("/insights"),
    anomalies: () => request<AnomalyDTO[]>("/insights/anomalies"),
    health: () => request<HealthDTO>("/insights/health"),
  },

  forecast: {
    get: (horizon: ForecastHorizon) => request<ForecastDTO>("/forecast", { query: { horizon } }),
  },

  ai: {
    categorize: (description: string, type?: "INCOME" | "EXPENSE") =>
      request<CategorizeResult>("/ai/categorize", { method: "POST", body: { description, type } }),
    chat: (message: string) =>
      request<ChatResponseDTO>("/ai/chat", { method: "POST", body: { message } }),
    history: () =>
      request<{ messages: ChatMessageDTO[]; suggestions: string[] }>("/ai/chat/history"),
    clear: () => request<void>("/ai/chat", { method: "DELETE" }),
  },

  categories: {
    list: () => request<CategoryDTO[]>("/categories"),
  },

  account: {
    updateProfile: (input: { name?: string; avatarUrl?: string | null }) =>
      request<UserDTO>("/account/profile", { method: "PUT", body: input }),
    updateSettings: (input: Record<string, unknown>) =>
      request<UserDTO>("/account/settings", { method: "PUT", body: input }),
    // The layout endpoints wrap the array in a { layout } envelope — unwrap it
    // here so callers get a plain WidgetLayout[] (matches the annotated type).
    getLayout: () =>
      request<{ layout: WidgetLayout[] }>("/account/preferences/dashboard").then((r) => r.layout),
    saveLayout: (layout: WidgetLayout[]) =>
      request<{ layout: WidgetLayout[] }>("/account/preferences/dashboard", {
        method: "PUT",
        body: { layout },
      }).then((r) => r.layout),
    resetLayout: () =>
      request<{ layout: WidgetLayout[] }>("/account/preferences/dashboard/reset", {
        method: "POST",
      }).then((r) => r.layout),
  },
};
