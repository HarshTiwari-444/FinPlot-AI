import { z } from "zod";
import {
  TRANSACTION_TYPES,
  PAYMENT_METHODS,
  CATEGORY_NAMES,
  EXPENSE_CATEGORY_NAMES,
  type TransactionType,
  type PaymentMethod,
} from "./categories";
import { ANALYTICS_RANGES, type AnalyticsRange } from "../services/analytics.service";

// Spread const tuples into typed mutable tuples so z.enum works regardless of
// the Zod version's readonly-tuple support, while preserving literal unions.
const TXN_TYPES = [...TRANSACTION_TYPES] as [TransactionType, ...TransactionType[]];
const PAY_METHODS = [...PAYMENT_METHODS] as [PaymentMethod, ...PaymentMethod[]];
const RANGES = [...ANALYTICS_RANGES] as [AnalyticsRange, ...AnalyticsRange[]];

const categoryName = z
  .string()
  .refine((v) => CATEGORY_NAMES.includes(v), { message: "Unknown category." });

const expenseCategoryName = z
  .string()
  .refine((v) => EXPENSE_CATEGORY_NAMES.includes(v), { message: "Budgets must use an expense category." });

// ── Auth ─────────────────────────────────────────────────────────
export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  email: z.string().trim().email("Enter a valid email."),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email."),
  password: z.string().min(1, "Password is required."),
});

// ── Transactions ─────────────────────────────────────────────────
export const transactionCreateSchema = z.object({
  type: z.enum(TXN_TYPES),
  amount: z.coerce.number().positive("Amount must be positive.").max(1e12),
  category: categoryName,
  description: z.string().trim().min(1, "Description is required.").max(200),
  date: z.coerce.date(),
  paymentMethod: z.enum(PAY_METHODS),
});

export const transactionUpdateSchema = transactionCreateSchema.partial().refine(
  (o) => Object.keys(o).length > 0,
  { message: "No fields to update." },
);

export const listQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  type: z.enum(TXN_TYPES).optional(),
  category: categoryName.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  sort: z.enum(["date", "amount"]).optional(),
  order: z.enum(["asc", "desc"]).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
});

// ── Budgets ──────────────────────────────────────────────────────
export const budgetSchema = z.object({
  category: expenseCategoryName,
  amount: z.coerce.number().positive("Budget must be positive.").max(1e12),
});

// ── Analytics / Forecast ─────────────────────────────────────────
export const analyticsQuerySchema = z.object({
  range: z.enum(RANGES).default("30d"),
  from: z.string().optional(),
  to: z.string().optional(),
});

export const forecastQuerySchema = z.object({
  horizon: z.coerce
    .number()
    .int()
    .refine((v) => [7, 30, 90].includes(v), { message: "Horizon must be 7, 30, or 90 days." })
    .default(30),
});

// ── AI ───────────────────────────────────────────────────────────
export const chatSchema = z.object({
  message: z.string().trim().min(1, "Ask a question.").max(500),
});

export const categorizeSchema = z.object({
  description: z.string().trim().min(1, "Description is required.").max(200),
  type: z.enum(TXN_TYPES).optional(),
});

// ── Profile / Settings ───────────────────────────────────────────
export const profileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    avatarUrl: z.string().trim().max(500000).nullable().optional(),
  })
  .refine((o) => Object.keys(o).length > 0, { message: "No fields to update." });

export const settingsSchema = z
  .object({
    currency: z.string().trim().min(1).max(8).optional(),
    theme: z.enum(["dark", "light", "system"]).optional(),
    notifyBudgetAlerts: z.boolean().optional(),
    notifyAnomalies: z.boolean().optional(),
    aiAutoCategorize: z.boolean().optional(),
  })
  .refine((o) => Object.keys(o).length > 0, { message: "No fields to update." });
