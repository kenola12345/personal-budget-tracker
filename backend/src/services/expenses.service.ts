import type { Expense as Row } from "@prisma/client";
import {
  type CategoryKey,
  type CreateExpenseInput,
  type Expense,
  type UpdateExpenseInput,
} from "@template/shared";

import { AppError } from "../errors/AppError.js";
import { guessCategory } from "../lib/categorize.js";
import { fromDate, monthRange, toDate } from "../lib/dates.js";
import { prisma } from "../lib/prisma.js";

export function toExpense(row: Row): Expense {
  return {
    id: row.id,
    date: fromDate(row.date),
    merchant: row.merchant,
    amount: row.amount,
    source: row.source,
    category: row.category as CategoryKey,
    note: row.note,
  };
}

export async function listExpenses(userId: string, month: string): Promise<Expense[]> {
  const { from, to } = monthRange(month);
  const rows = await prisma.expense.findMany({
    where: { userId, date: { gte: toDate(from), lte: toDate(to) } },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });
  return rows.map(toExpense);
}

/** Typed by hand: the category is guessed from the name unless the user picked one. */
export async function createExpense(userId: string, input: CreateExpenseInput): Promise<Expense> {
  const row = await prisma.expense.create({
    data: {
      userId,
      date: toDate(input.date),
      merchant: input.merchant,
      amount: input.amount,
      category: input.category ?? guessCategory(input.merchant),
      note: input.note ?? null,
    },
  });
  return toExpense(row);
}

async function owned(userId: string, id: string): Promise<void> {
  const found = await prisma.expense.findFirst({ where: { id, userId }, select: { id: true } });
  if (!found) throw new AppError("NOT_FOUND", "Spending not found");
}

export async function updateExpense(
  userId: string,
  id: string,
  input: UpdateExpenseInput,
): Promise<Expense> {
  await owned(userId, id);
  const { date, ...rest } = input;
  const row = await prisma.expense.update({
    where: { id },
    data: { ...rest, ...(date && { date: toDate(date) }) },
  });
  return toExpense(row);
}

export async function deleteExpense(userId: string, id: string): Promise<void> {
  await owned(userId, id);
  await prisma.expense.delete({ where: { id } });
}
