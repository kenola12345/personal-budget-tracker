import type { Prisma } from "@prisma/client";
import type {
  CreateTransactionInput,
  CurrencyCode,
  ListTransactionsQuery,
  Transaction,
  UpdateTransactionInput,
} from "@template/shared";

import { AppError } from "../errors/AppError.js";
import { prisma } from "../lib/prisma.js";

// Every query is scoped by userId; someone else's record answers NOT_FOUND.

export const transactionInclude = {
  splits: true,
  account: { select: { currency: true } },
} satisfies Prisma.TransactionInclude;
export type TransactionRow = Prisma.TransactionGetPayload<{ include: typeof transactionInclude }>;

const toDate = (value: string): Date => new Date(`${value}T00:00:00.000Z`);
const fromDate = (value: Date): string => value.toISOString().slice(0, 10);

export function toTransaction(row: TransactionRow): Transaction {
  return {
    id: row.id,
    accountId: row.accountId,
    currency: row.account.currency as CurrencyCode,
    date: fromDate(row.date),
    merchant: row.merchant,
    amount: row.amount,
    direction: row.direction,
    categoryId: row.categoryId,
    paymentType: row.paymentType,
    installmentNo: row.installmentNo,
    installmentTotal: row.installmentTotal,
    originalAmount: row.originalAmount,
    originalCurrency: row.originalCurrency as CurrencyCode | null,
    fxRate: row.fxRate?.toNumber() ?? null,
    fxDate: row.fxDate ? fromDate(row.fxDate) : null,
    tags: row.tags,
    note: row.note,
    splits: row.splits.map((s) => ({ categoryId: s.categoryId, amount: s.amount })),
  };
}

function invalid(field: string, message: string): AppError {
  return new AppError("VALIDATION_ERROR", "Some fields are invalid", [{ field, message }]);
}

async function findOwned(userId: string, id: string): Promise<TransactionRow> {
  const row = await prisma.transaction.findFirst({
    where: { id, userId },
    include: transactionInclude,
  });
  if (!row) throw new AppError("NOT_FOUND", "Transaction not found");
  return row;
}

/** Category (and split categories) must belong to the user and match the money direction. */
async function assertCategories(
  userId: string,
  direction: "IN" | "OUT",
  categoryIds: string[],
): Promise<void> {
  const unique = [...new Set(categoryIds)];
  if (unique.length === 0) return;
  const rows = await prisma.category.findMany({ where: { userId, id: { in: unique } } });
  if (rows.length !== unique.length) throw new AppError("NOT_FOUND", "Category not found");
  if (rows.some((c) => c.direction !== direction)) {
    throw invalid("categoryId", "Category doesn't match income / expense");
  }
}

export async function listTransactions(
  userId: string,
  q: ListTransactionsQuery,
): Promise<Transaction[]> {
  const where: Prisma.TransactionWhereInput = { userId };
  if (q.from || q.to)
    where.date = { ...(q.from && { gte: toDate(q.from) }), ...(q.to && { lte: toDate(q.to) }) };
  if (q.accountId) where.accountId = q.accountId;
  if (q.tag) where.tags = { has: q.tag };
  // A category filter also finds transactions that only reach it through a split.
  if (q.categoryId) {
    where.OR = [{ categoryId: q.categoryId }, { splits: { some: { categoryId: q.categoryId } } }];
  }
  const rows = await prisma.transaction.findMany({
    where,
    include: transactionInclude,
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: q.limit,
  });
  return rows.map(toTransaction);
}

export async function createTransaction(
  userId: string,
  input: CreateTransactionInput,
): Promise<Transaction> {
  const account = await prisma.account.findFirst({ where: { id: input.accountId, userId } });
  if (!account) throw new AppError("NOT_FOUND", "Account not found");
  const splits = input.splits ?? [];
  validateShape(input.amount, splits, input.installmentNo, input.installmentTotal);
  await assertCategories(userId, input.direction, [
    ...(input.categoryId ? [input.categoryId] : []),
    ...splits.map((s) => s.categoryId),
  ]);

  const row = await prisma.transaction.create({
    data: {
      userId,
      accountId: input.accountId,
      date: toDate(input.date),
      merchant: input.merchant,
      amount: input.amount,
      direction: input.direction,
      // A split transaction is categorised by its parts, not by a single category.
      categoryId: splits.length > 0 ? null : (input.categoryId ?? null),
      paymentType: input.paymentType ?? "ONE_TIME",
      installmentNo: input.installmentNo ?? null,
      installmentTotal: input.installmentTotal ?? null,
      originalAmount: input.originalAmount ?? null,
      originalCurrency: input.originalCurrency ?? null,
      fxRate: input.fxRate ?? null,
      fxDate: input.fxDate ? toDate(input.fxDate) : null,
      tags: input.tags ?? [],
      note: input.note ?? null,
      splits: { create: splits },
    },
    include: transactionInclude,
  });
  return toTransaction(row);
}

function validateShape(
  amount: number,
  splits: { amount: number }[],
  no: number | null | undefined,
  total: number | null | undefined,
): void {
  if (splits.length > 0 && splits.reduce((sum, s) => sum + s.amount, 0) !== amount) {
    throw invalid("splits", "Split parts must add up to the transaction amount");
  }
  const hasNo = no !== null && no !== undefined;
  const hasTotal = total !== null && total !== undefined;
  if (hasNo !== hasTotal) {
    throw invalid("installmentNo", "Set both the installment number and the total, or neither");
  }
  if (hasNo && hasTotal && no > total) {
    throw invalid("installmentNo", "Installment number can't be above the total");
  }
}

export async function updateTransaction(
  userId: string,
  id: string,
  input: UpdateTransactionInput,
): Promise<Transaction> {
  const existing = await findOwned(userId, id);
  if (input.accountId) {
    const account = await prisma.account.findFirst({ where: { id: input.accountId, userId } });
    if (!account) throw new AppError("NOT_FOUND", "Account not found");
  }

  const amount = input.amount ?? existing.amount;
  const direction = input.direction ?? existing.direction;
  // Changing the amount while keeping old splits would leave them not adding up.
  if (input.amount !== undefined && input.splits === undefined && existing.splits.length > 0) {
    throw invalid("splits", "Update the split parts together with the amount");
  }
  const splits = input.splits ?? existing.splits;
  validateShape(
    amount,
    splits,
    input.installmentNo === undefined ? existing.installmentNo : input.installmentNo,
    input.installmentTotal === undefined ? existing.installmentTotal : input.installmentTotal,
  );
  const categoryId = input.categoryId === undefined ? existing.categoryId : input.categoryId;
  await assertCategories(userId, direction, [
    ...(categoryId ? [categoryId] : []),
    ...splits.map((s) => s.categoryId),
  ]);

  const row = await prisma.$transaction(async (tx) => {
    if (input.splits !== undefined)
      await tx.transactionSplit.deleteMany({ where: { transactionId: id } });
    return tx.transaction.update({
      where: { id },
      data: {
        ...(input.accountId && { accountId: input.accountId }),
        ...(input.date && { date: toDate(input.date) }),
        ...(input.merchant && { merchant: input.merchant }),
        amount,
        direction,
        categoryId: splits.length > 0 ? null : categoryId,
        ...(input.paymentType && { paymentType: input.paymentType }),
        ...(input.installmentNo !== undefined && { installmentNo: input.installmentNo }),
        ...(input.installmentTotal !== undefined && { installmentTotal: input.installmentTotal }),
        ...(input.originalAmount !== undefined && { originalAmount: input.originalAmount }),
        ...(input.originalCurrency !== undefined && { originalCurrency: input.originalCurrency }),
        ...(input.fxRate !== undefined && { fxRate: input.fxRate }),
        ...(input.fxDate !== undefined && { fxDate: input.fxDate ? toDate(input.fxDate) : null }),
        ...(input.tags && { tags: input.tags }),
        ...(input.note !== undefined && { note: input.note }),
        ...(input.splits !== undefined && { splits: { create: input.splits } }),
      },
      include: transactionInclude,
    });
  });
  return toTransaction(row);
}

export async function deleteTransaction(userId: string, id: string): Promise<void> {
  await findOwned(userId, id);
  await prisma.transaction.delete({ where: { id } });
}
