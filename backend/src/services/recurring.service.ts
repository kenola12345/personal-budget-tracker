import type { Recurring as RecurringRow } from "@prisma/client";
import type {
  CreateRecurringInput,
  CurrencyCode,
  RecurringItem,
  UpdateRecurringInput,
} from "@template/shared";

import { AppError } from "../errors/AppError.js";
import { prisma } from "../lib/prisma.js";
import { nextOccurrence, todayUtc } from "../lib/schedule.js";

type Row = RecurringRow & { account: { currency: string } };

function toItem(row: Row, today: string): RecurringItem {
  return {
    id: row.id,
    name: row.name,
    amount: row.amount,
    currency: row.account.currency as CurrencyCode,
    direction: row.direction,
    frequency: row.frequency,
    dayOfMonth: row.dayOfMonth,
    monthOfYear: row.monthOfYear,
    dayOfWeek: row.dayOfWeek,
    accountId: row.accountId,
    categoryId: row.categoryId,
    active: row.active,
    nextDue: nextOccurrence(row, today),
  };
}

const include = { account: { select: { currency: true } } } as const;

async function assertOwned(
  userId: string,
  accountId?: string,
  categoryId?: string | null,
): Promise<void> {
  if (accountId && !(await prisma.account.findFirst({ where: { id: accountId, userId } }))) {
    throw new AppError("NOT_FOUND", "Account not found");
  }
  if (categoryId && !(await prisma.category.findFirst({ where: { id: categoryId, userId } }))) {
    throw new AppError("NOT_FOUND", "Category not found");
  }
}

export async function listRecurring(userId: string): Promise<RecurringItem[]> {
  const today = todayUtc();
  const rows = await prisma.recurring.findMany({
    where: { userId },
    include,
    orderBy: { name: "asc" },
  });
  return rows.map((r) => toItem(r, today)).sort((a, b) => a.nextDue.localeCompare(b.nextDue));
}

export async function createRecurring(
  userId: string,
  input: CreateRecurringInput,
): Promise<RecurringItem> {
  await assertOwned(userId, input.accountId, input.categoryId);
  const row = await prisma.recurring.create({
    data: {
      userId,
      name: input.name,
      amount: input.amount,
      direction: input.direction,
      frequency: input.frequency,
      // Keep only the fields that apply to the frequency, so stale values can't linger.
      dayOfMonth: input.frequency === "WEEKLY" ? null : (input.dayOfMonth ?? null),
      monthOfYear: input.frequency === "YEARLY" ? (input.monthOfYear ?? null) : null,
      dayOfWeek: input.frequency === "WEEKLY" ? (input.dayOfWeek ?? null) : null,
      accountId: input.accountId,
      categoryId: input.categoryId ?? null,
      active: input.active ?? true,
    },
    include,
  });
  return toItem(row, todayUtc());
}

export async function updateRecurring(
  userId: string,
  id: string,
  input: UpdateRecurringInput,
): Promise<RecurringItem> {
  const existing = await prisma.recurring.findFirst({ where: { id, userId } });
  if (!existing) throw new AppError("NOT_FOUND", "Recurring item not found");
  await assertOwned(userId, input.accountId, input.categoryId);
  const row = await prisma.recurring.update({ where: { id }, data: input, include });
  return toItem(row, todayUtc());
}

export async function deleteRecurring(userId: string, id: string): Promise<void> {
  const existing = await prisma.recurring.findFirst({ where: { id, userId } });
  if (!existing) throw new AppError("NOT_FOUND", "Recurring item not found");
  await prisma.recurring.delete({ where: { id } });
}
