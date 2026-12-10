import type { Recurring as RecurringRow, RecurringOverride } from "@prisma/client";
import type {
  ChangeRecurringInput,
  CreateRecurringInput,
  CurrencyCode,
  RecurringItem,
  SetOverrideInput,
  UpdateRecurringInput,
} from "@template/shared";

import { AppError } from "../errors/AppError.js";
import { prisma } from "../lib/prisma.js";
import { inPeriod, occurrencesBetween, todayUtc } from "../lib/schedule.js";

type Row = RecurringRow & { account: { currency: string }; overrides: RecurringOverride[] };

const addMonths = (month: string, by: number): string => {
  const [y = 0, m = 0] = month.split("-").map(Number);
  const index = y * 12 + (m - 1) + by;
  return `${String(Math.floor(index / 12))}-${String((index % 12) + 1).padStart(2, "0")}`;
};

/** The next due date inside the item's start/end months (a far-future start waits, an ended item has none). */
function nextDue(row: RecurringRow, today: string): string | null {
  let from = today;
  if (row.startMonth && `${row.startMonth}-01` > from) from = `${row.startMonth}-01`;
  const to = row.endMonth ? `${addMonths(row.endMonth, 1)}-01` : null;
  // Look up to ~2 years ahead: enough for yearly items, and it can never loop forever.
  const horizon = new Date(`${from}T00:00:00Z`);
  horizon.setUTCFullYear(horizon.getUTCFullYear() + 2);
  const dates = occurrencesBetween(row, from, horizon.toISOString().slice(0, 10));
  return dates.find((d) => inPeriod(row, d) && (to === null || d < to)) ?? null;
}

function toItem(row: Row, today: string): RecurringItem {
  const due = row.active ? nextDue(row, today) : null;
  const override = due ? row.overrides.find((o) => o.month === due.slice(0, 7)) : undefined;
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
    startMonth: row.startMonth,
    endMonth: row.endMonth,
    overrides: row.overrides
      .map((o) => ({ month: o.month, amount: o.amount }))
      .sort((a, b) => b.month.localeCompare(a.month)),
    nextDue: due,
    nextAmount: due ? (override?.amount ?? row.amount) : null,
  };
}

const include = { account: { select: { currency: true } }, overrides: true } as const;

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
  // Soonest first; ended items (no next date) go to the bottom, still visible as history.
  return rows
    .map((r) => toItem(r, today))
    .sort((a, b) => (a.nextDue ?? "9999").localeCompare(b.nextDue ?? "9999"));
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
      startMonth: input.startMonth ?? null,
      endMonth: input.endMonth ?? null,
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
  const start = input.startMonth === undefined ? existing.startMonth : input.startMonth;
  const end = input.endMonth === undefined ? existing.endMonth : input.endMonth;
  if (start && end && end < start) {
    throw new AppError("VALIDATION_ERROR", "Some fields are invalid", [
      { field: "endMonth", message: "The end can't be before the start" },
    ]);
  }
  const row = await prisma.recurring.update({ where: { id }, data: input, include });
  return toItem(row, todayUtc());
}

/**
 * A change of job / rent / plan: the current item ends the month before `fromMonth` and a copy
 * starts on `fromMonth` with the new pay day or amount. Past months keep the old values.
 */
export async function changeRecurring(
  userId: string,
  id: string,
  input: ChangeRecurringInput,
): Promise<RecurringItem> {
  const existing = await prisma.recurring.findFirst({ where: { id, userId } });
  if (!existing) throw new AppError("NOT_FOUND", "Recurring item not found");
  if (existing.startMonth && input.fromMonth <= existing.startMonth) {
    throw new AppError("VALIDATION_ERROR", "Some fields are invalid", [
      { field: "fromMonth", message: "Choose a month after this one starts" },
    ]);
  }
  const row = await prisma.$transaction(async (tx) => {
    await tx.recurring.update({
      where: { id },
      data: { endMonth: addMonths(input.fromMonth, -1) },
    });
    return tx.recurring.create({
      data: {
        userId,
        name: input.name ?? existing.name,
        amount: input.amount ?? existing.amount,
        direction: existing.direction,
        frequency: existing.frequency,
        dayOfMonth:
          existing.frequency === "WEEKLY" ? null : (input.dayOfMonth ?? existing.dayOfMonth),
        monthOfYear: existing.monthOfYear,
        dayOfWeek: existing.dayOfWeek,
        accountId: existing.accountId,
        categoryId: existing.categoryId,
        active: existing.active,
        startMonth: input.fromMonth,
        endMonth: existing.endMonth,
      },
      include,
    });
  });
  return toItem(row, todayUtc());
}

/** "This month it was different" (overtime, an extra housing fee): set the real amount for one month. */
export async function setOverride(
  userId: string,
  id: string,
  month: string,
  input: SetOverrideInput,
): Promise<RecurringItem> {
  const existing = await prisma.recurring.findFirst({ where: { id, userId } });
  if (!existing) throw new AppError("NOT_FOUND", "Recurring item not found");
  await prisma.recurringOverride.upsert({
    where: { recurringId_month: { recurringId: id, month } },
    create: { recurringId: id, month, amount: input.amount },
    update: { amount: input.amount },
  });
  const row = await prisma.recurring.findUniqueOrThrow({ where: { id }, include });
  return toItem(row, todayUtc());
}

export async function clearOverride(
  userId: string,
  id: string,
  month: string,
): Promise<RecurringItem> {
  const existing = await prisma.recurring.findFirst({ where: { id, userId } });
  if (!existing) throw new AppError("NOT_FOUND", "Recurring item not found");
  await prisma.recurringOverride.deleteMany({ where: { recurringId: id, month } });
  const row = await prisma.recurring.findUniqueOrThrow({ where: { id }, include });
  return toItem(row, todayUtc());
}

/** What was scheduled in [from, to] for one currency, with adjusted amounts applied. Used by the history. */
export async function scheduledBetween(userId: string, currency: string, from: string, to: string) {
  const rows = await prisma.recurring.findMany({
    where: { userId, active: true, account: { currency } },
    include,
  });
  return rows.flatMap((row) =>
    occurrencesBetween(row, from, to)
      .filter((date) => inPeriod(row, date))
      .map((date) => {
        const override = row.overrides.find((o) => o.month === date.slice(0, 7));
        return {
          id: row.id,
          name: row.name,
          direction: row.direction,
          categoryId: row.categoryId,
          date,
          amount: override?.amount ?? row.amount,
          adjusted: override !== undefined,
        };
      }),
  );
}

export async function deleteRecurring(userId: string, id: string): Promise<void> {
  const existing = await prisma.recurring.findFirst({ where: { id, userId } });
  if (!existing) throw new AppError("NOT_FOUND", "Recurring item not found");
  await prisma.recurring.delete({ where: { id } });
}
