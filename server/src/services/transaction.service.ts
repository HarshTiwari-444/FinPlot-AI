import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { toRecent } from "./finance.service";
import { badRequest, notFound } from "../utils/httpError";
import type { RecentTransaction, TransactionListDTO } from "../types/dto";
import type { TransactionType, PaymentMethod } from "../utils/categories";

async function resolveCategoryId(name: string): Promise<string> {
  const cat = await prisma.category.findUnique({ where: { name } });
  if (!cat) throw badRequest(`Unknown category: ${name}`, "UNKNOWN_CATEGORY");
  return cat.id;
}

export interface ListParams {
  search?: string;
  type?: TransactionType;
  category?: string;
  from?: Date;
  to?: Date;
  sort?: "date" | "amount";
  order?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

/** Paginated, filtered, sorted transaction list — always scoped to the user. */
export async function listTransactions(userId: string, params: ListParams): Promise<TransactionListDTO> {
  const where: Prisma.TransactionWhereInput = { userId };
  if (params.type) where.type = params.type;
  if (params.category) where.categoryId = await resolveCategoryId(params.category);
  if (params.search) where.description = { contains: params.search };
  if (params.from || params.to) {
    const range: Prisma.DateTimeFilter = {};
    if (params.from) range.gte = params.from;
    if (params.to) range.lte = params.to;
    where.date = range;
  }

  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const sortField = params.sort ?? "date";
  const orderBy: Prisma.TransactionOrderByWithRelationInput = { [sortField]: params.order ?? "desc" };

  const [total, rows] = await Promise.all([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({
      where,
      include: { category: true },
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    items: rows.map(toRecent),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export interface CreateInput {
  type: TransactionType;
  amount: number;
  category: string;
  description: string;
  date: Date;
  paymentMethod: PaymentMethod;
}

export async function createTransaction(userId: string, input: CreateInput): Promise<RecentTransaction> {
  const categoryId = await resolveCategoryId(input.category);
  const t = await prisma.transaction.create({
    data: {
      userId,
      categoryId,
      type: input.type,
      amount: input.amount,
      description: input.description.trim(),
      date: input.date,
      paymentMethod: input.paymentMethod,
    },
    include: { category: true },
  });
  return toRecent(t);
}

export type UpdateInput = Partial<CreateInput>;

export async function updateTransaction(
  userId: string,
  id: string,
  input: UpdateInput,
): Promise<RecentTransaction> {
  // Ownership check FIRST — a user can only ever mutate their own rows.
  const existing = await prisma.transaction.findFirst({ where: { id, userId } });
  if (!existing) throw notFound("Transaction not found.");

  const data: Prisma.TransactionUpdateInput = {};
  if (input.type) data.type = input.type;
  if (input.amount !== undefined) data.amount = input.amount;
  if (input.description !== undefined) data.description = input.description.trim();
  if (input.date) data.date = input.date;
  if (input.paymentMethod) data.paymentMethod = input.paymentMethod;
  if (input.category) data.category = { connect: { id: await resolveCategoryId(input.category) } };

  const t = await prisma.transaction.update({
    where: { id },
    data,
    include: { category: true },
  });
  return toRecent(t);
}

export async function deleteTransaction(userId: string, id: string): Promise<void> {
  const existing = await prisma.transaction.findFirst({ where: { id, userId } });
  if (!existing) throw notFound("Transaction not found.");
  await prisma.transaction.delete({ where: { id } });
}
