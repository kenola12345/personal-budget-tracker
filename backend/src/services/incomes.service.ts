import type { Income as Row } from "@prisma/client";
import type { CreateIncomeInput, Income, UpdateIncomeInput } from "@template/shared";

import { AppError } from "../errors/AppError.js";
import { fromDate, monthRange, toDate } from "../lib/dates.js";
import { prisma } from "../lib/prisma.js";

function toIncome(row: Row): Income {
  return { id: row.id, date: fromDate(row.date), label: row.label, amount: row.amount };
}

export async function listIncomes(userId: string, month: string): Promise<Income[]> {
  const { from, to } = monthRange(month);
  const rows = await prisma.income.findMany({
    where: { userId, date: { gte: toDate(from), lte: toDate(to) } },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });
  return rows.map(toIncome);
}

export async function createIncome(userId: string, input: CreateIncomeInput): Promise<Income> {
  return toIncome(
    await prisma.income.create({ data: { userId, ...input, date: toDate(input.date) } }),
  );
}

async function owned(userId: string, id: string): Promise<void> {
  const found = await prisma.income.findFirst({ where: { id, userId }, select: { id: true } });
  if (!found) throw new AppError("NOT_FOUND", "Income not found");
}

export async function updateIncome(
  userId: string,
  id: string,
  input: UpdateIncomeInput,
): Promise<Income> {
  await owned(userId, id);
  const { date, ...rest } = input;
  const row = await prisma.income.update({
    where: { id },
    data: { ...rest, ...(date && { date: toDate(date) }) },
  });
  return toIncome(row);
}

export async function deleteIncome(userId: string, id: string): Promise<void> {
  await owned(userId, id);
  await prisma.income.delete({ where: { id } });
}
