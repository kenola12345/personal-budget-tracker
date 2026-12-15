import type {
  BudgetProgress,
  BudgetsOverview,
  BudgetState,
  CreateBudgetInput,
  CurrencyCode,
  UpdateBudgetInput,
} from "@template/shared";

import { AppError } from "../errors/AppError.js";
import { budgetMonthOf, lastMonths, monthRange } from "../lib/budget-month.js";
import { prisma } from "../lib/prisma.js";
import { daysBetween, todayUtc } from "../lib/schedule.js";
import { scheduledBetween } from "./recurring.service.js";

const toDate = (value: string): Date => new Date(`${value}T00:00:00.000Z`);

type Entry = { categoryId: string | null; amount: number; date: string };

function stateOf(percent: number): BudgetState {
  if (percent > 100) return "over";
  return percent >= 75 ? "warn" : "ok";
}

export async function createBudget(userId: string, input: CreateBudgetInput) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { mainCurrency: true },
  });
  const currency = input.currency ?? user.mainCurrency;
  const categoryId = input.categoryId ?? null;
  if (categoryId) {
    const category = await prisma.category.findFirst({ where: { id: categoryId, userId } });
    if (!category) throw new AppError("NOT_FOUND", "Category not found");
    if (category.direction !== "OUT") {
      throw new AppError("VALIDATION_ERROR", "Some fields are invalid", [
        { field: "categoryId", message: "Budgets are for spending categories" },
      ]);
    }
  }
  // The database can't enforce uniqueness when categoryId is null, so it is checked here.
  const clash = await prisma.budget.findFirst({ where: { userId, categoryId, currency } });
  if (clash) throw new AppError("BUDGET_EXISTS", "There is already a budget for this");
  return prisma.budget.create({
    data: { userId, categoryId, currency, limit: input.limit, rollover: input.rollover ?? false },
  });
}

export async function updateBudget(userId: string, id: string, input: UpdateBudgetInput) {
  const existing = await prisma.budget.findFirst({ where: { id, userId } });
  if (!existing) throw new AppError("NOT_FOUND", "Budget not found");
  return prisma.budget.update({ where: { id }, data: input });
}

export async function deleteBudget(userId: string, id: string): Promise<void> {
  const existing = await prisma.budget.findFirst({ where: { id, userId } });
  if (!existing) throw new AppError("NOT_FOUND", "Budget not found");
  await prisma.budget.delete({ where: { id } });
}

/** This month's use of every budget. Spending is recorded purchases (by part when split) plus recurring payments. */
export async function budgetProgress(userId: string): Promise<BudgetsOverview> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { monthStartDay: true },
  });
  const today = todayUtc();
  const month = budgetMonthOf(today, user.monthStartDay);
  const current = monthRange(month, user.monthStartDay);
  const prevMonth = lastMonths(month, 2)[0] ?? month;
  const previous = monthRange(prevMonth, user.monthStartDay);

  const [budgets, categories] = await Promise.all([
    prisma.budget.findMany({ where: { userId }, orderBy: { id: "asc" } }),
    prisma.category.findMany({
      where: { userId },
      select: { id: true, name: true, parentId: true },
    }),
  ]);
  const parentOf = new Map(categories.map((c) => [c.id, c.parentId]));
  const nameOf = new Map(categories.map((c) => [c.id, c.name]));

  // Spending entries per currency over both months, loaded once for all budgets of that currency.
  const entries = new Map<string, Entry[]>();
  for (const currency of new Set(budgets.map((b) => b.currency))) {
    const [rows, scheduled] = await Promise.all([
      prisma.transaction.findMany({
        where: {
          userId,
          direction: "OUT",
          account: { currency },
          date: { gte: toDate(previous.from), lte: toDate(current.to) },
        },
        include: { splits: true },
      }),
      scheduledBetween(userId, currency, previous.from, current.to),
    ]);
    entries.set(currency, [
      ...rows.flatMap((t) => {
        const date = t.date.toISOString().slice(0, 10);
        const parts =
          t.splits.length > 0 ? t.splits : [{ categoryId: t.categoryId, amount: t.amount }];
        return parts.map((p) => ({ categoryId: p.categoryId, amount: p.amount, date }));
      }),
      ...scheduled
        .filter((p) => p.direction === "OUT")
        .map((p) => ({ categoryId: p.categoryId, amount: p.amount, date: p.date })),
    ]);
  }

  // A budget on a category covers its subcategories; the overall budget covers everything.
  const covers = (budgetCategory: string | null, entryCategory: string | null): boolean =>
    budgetCategory === null ||
    (entryCategory !== null &&
      (entryCategory === budgetCategory || parentOf.get(entryCategory) === budgetCategory));
  const spentIn = (list: Entry[], budgetCategory: string | null, from: string, to: string) =>
    list
      .filter((e) => e.date >= from && e.date <= to && covers(budgetCategory, e.categoryId))
      .reduce((sum, e) => sum + e.amount, 0);

  const daysLeft = Math.max(1, daysBetween(today, current.to) + 1);
  const progress = budgets.map((b): BudgetProgress => {
    const list = entries.get(b.currency) ?? [];
    const spent = spentIn(list, b.categoryId, current.from, current.to);
    const carried = b.rollover
      ? Math.max(0, b.limit - spentIn(list, b.categoryId, previous.from, previous.to))
      : 0;
    const available = b.limit + carried;
    const percent = Math.round((spent / available) * 100);
    return {
      id: b.id,
      categoryId: b.categoryId,
      categoryName: b.categoryId ? (nameOf.get(b.categoryId) ?? null) : null,
      currency: b.currency as CurrencyCode,
      limit: b.limit,
      rollover: b.rollover,
      carried,
      spent,
      left: available - spent,
      percent,
      state: stateOf(percent),
      daysLeft,
    };
  });
  // The overall budget first, then the fullest bars.
  progress.sort(
    (a, b) =>
      Number(b.categoryId === null) - Number(a.categoryId === null) || b.percent - a.percent,
  );
  return { month, from: current.from, to: current.to, budgets: progress };
}
