import type {
  CurrencyCode,
  HistoryReport,
  MonthForecast,
  MonthlyReport,
  SetNetWorthInput,
  TrendReport,
} from "@template/shared";

import { budgetMonthOf, lastMonths, monthRange } from "../lib/budget-month.js";
import { prisma } from "../lib/prisma.js";
import { daysBetween, todayUtc } from "../lib/schedule.js";
import { scheduledBetween } from "./recurring.service.js";

const toDate = (value: string): Date => new Date(`${value}T00:00:00.000Z`);

async function userSettings(userId: string) {
  return prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { mainCurrency: true, monthStartDay: true },
  });
}

/** Transactions of one currency in a date range. Accounts in other currencies are never mixed in. */
function fetchRange(userId: string, currency: string, from: string, to: string) {
  return prisma.transaction.findMany({
    where: { userId, date: { gte: toDate(from), lte: toDate(to) }, account: { currency } },
    select: {
      date: true,
      amount: true,
      direction: true,
      categoryId: true,
      splits: { select: { categoryId: true, amount: true } },
    },
  });
}

export async function monthlyReport(
  userId: string,
  month?: string,
  currency?: CurrencyCode,
): Promise<MonthlyReport> {
  const settings = await userSettings(userId);
  const cur = currency ?? (settings.mainCurrency as CurrencyCode);
  const m = month ?? budgetMonthOf(todayUtc(), settings.monthStartDay);
  const { from, to } = monthRange(m, settings.monthStartDay);

  const [rows, categories] = await Promise.all([
    fetchRange(userId, cur, from, to),
    prisma.category.findMany({ where: { userId }, select: { id: true, parentId: true } }),
  ]);
  // Roll subcategories up so the donut shows a handful of slices, not dozens.
  const topLevel = new Map(categories.map((c) => [c.id, c.parentId ?? c.id]));

  let income = 0;
  let expenses = 0;
  const byCategory = new Map<string | null, number>();
  for (const t of rows) {
    if (t.direction === "IN") {
      income += t.amount;
      continue;
    }
    expenses += t.amount;
    // A split transaction counts by its parts, so each part lands in its own category.
    const parts = t.splits.length > 0 ? t.splits : [{ categoryId: t.categoryId, amount: t.amount }];
    for (const part of parts) {
      const id = part.categoryId ? (topLevel.get(part.categoryId) ?? part.categoryId) : null;
      byCategory.set(id, (byCategory.get(id) ?? 0) + part.amount);
    }
  }

  return {
    month: m,
    from,
    to,
    currency: cur,
    income,
    expenses,
    byCategory: [...byCategory.entries()]
      .map(([categoryId, amount]) => ({ categoryId, amount }))
      .sort((a, b) => b.amount - a.amount),
  };
}

export async function trendReport(
  userId: string,
  months: number,
  currency?: CurrencyCode,
): Promise<TrendReport> {
  const settings = await userSettings(userId);
  const cur = currency ?? (settings.mainCurrency as CurrencyCode);
  const list = lastMonths(budgetMonthOf(todayUtc(), settings.monthStartDay), months);
  const ranges = list.map((m) => ({ month: m, ...monthRange(m, settings.monthStartDay) }));

  // One query for the whole window, then bucket by date.
  const first = ranges[0];
  const last = ranges[ranges.length - 1];
  const rows = first && last ? await fetchRange(userId, cur, first.from, last.to) : [];

  const points = ranges.map((r) => {
    let income = 0;
    let expenses = 0;
    for (const t of rows) {
      const day = t.date.toISOString().slice(0, 10);
      if (day < r.from || day > r.to) continue;
      if (t.direction === "IN") income += t.amount;
      else expenses += t.amount;
    }
    return { month: r.month, income, expenses };
  });
  return { currency: cur, points };
}

/**
 * Month-by-month history for one currency: income, spending by category, card bills and net worth.
 * Nothing is converted between currencies.
 */
export async function historyReport(
  userId: string,
  months: number,
  currency?: CurrencyCode,
): Promise<HistoryReport> {
  const settings = await userSettings(userId);
  const cur = currency ?? (settings.mainCurrency as CurrencyCode);
  const list = lastMonths(budgetMonthOf(todayUtc(), settings.monthStartDay), months);
  const ranges = list.map((m) => ({ month: m, ...monthRange(m, settings.monthStartDay) }));
  const first = ranges[0];
  const last = ranges[ranges.length - 1];
  if (!first || !last) return { currency: cur, months: [] };

  const [rows, categories, bills, snapshots, scheduledAll, overrides] = await Promise.all([
    fetchRange(userId, cur, first.from, last.to),
    prisma.category.findMany({ where: { userId }, select: { id: true, parentId: true } }),
    prisma.bill.findMany({
      where: {
        userId,
        paymentDate: { gte: toDate(first.from), lte: toDate(last.to) },
        account: { currency: cur },
      },
      select: { paymentDate: true, totalAmount: true },
    }),
    prisma.balanceSnapshot.findMany({
      where: { userId, account: { currency: cur, includeInTotal: true, archived: false } },
      orderBy: { takenAt: "asc" },
      select: { accountId: true, amount: true, takenAt: true },
    }),
    scheduledBetween(userId, cur, first.from, last.to),
    prisma.netWorthOverride.findMany({ where: { userId, currency: cur } }),
  ]);
  const topLevel = new Map(categories.map((c) => [c.id, c.parentId ?? c.id]));

  const result = ranges.map((r) => {
    let income = 0;
    let expenses = 0;
    const byCategory = new Map<string | null, number>();
    for (const t of rows) {
      const day = t.date.toISOString().slice(0, 10);
      if (day < r.from || day > r.to) continue;
      if (t.direction === "IN") {
        income += t.amount;
        continue;
      }
      expenses += t.amount;
      const parts =
        t.splits.length > 0 ? t.splits : [{ categoryId: t.categoryId, amount: t.amount }];
      for (const part of parts) {
        const id = part.categoryId ? (topLevel.get(part.categoryId) ?? part.categoryId) : null;
        byCategory.set(id, (byCategory.get(id) ?? 0) + part.amount);
      }
    }
    // Scheduled income and fixed costs: shown for every month, past ones included.
    const scheduled = scheduledAll
      .filter((p) => p.date >= r.from && p.date <= r.to)
      .sort((a, b) => a.date.localeCompare(b.date));
    const sumOf = (direction: "IN" | "OUT") =>
      scheduled.filter((p) => p.direction === direction).reduce((t, p) => t + p.amount, 0);

    // Recurring payments count as spending in their category; recurring income counts as income.
    for (const p of scheduled) {
      if (p.direction !== "OUT") continue;
      const id = p.categoryId ? (topLevel.get(p.categoryId) ?? p.categoryId) : null;
      byCategory.set(id, (byCategory.get(id) ?? 0) + p.amount);
    }
    income += sumOf("IN");
    expenses += sumOf("OUT");
    // Only what has already happened counts towards net worth: a salary or rent due later this
    // month is not in your balances yet.
    const today = todayUtc();
    const happened = (day: string) => day >= r.from && day <= r.to && day <= today;
    const chainSaved =
      rows.reduce((sum, t) => {
        const day = t.date.toISOString().slice(0, 10);
        return happened(day) ? sum + (t.direction === "IN" ? t.amount : -t.amount) : sum;
      }, 0) +
      scheduled.reduce(
        (sum, p) => (happened(p.date) ? sum + (p.direction === "IN" ? p.amount : -p.amount) : sum),
        0,
      );
    const billed = bills
      .filter((b) => {
        const day = b.paymentDate.toISOString().slice(0, 10);
        return day >= r.from && day <= r.to;
      })
      .reduce((sum, b) => sum + b.totalAmount, 0);

    // Net worth at the end of the month: each account's last balance taken by then.
    const endOfMonth = new Date(`${r.to}T23:59:59.999Z`);
    const latest = new Map<string, number>();
    for (const snap of snapshots) {
      if (snap.takenAt <= endOfMonth) latest.set(snap.accountId, snap.amount);
    }
    const atEnd = latest.size > 0 ? [...latest.values()].reduce((a, b) => a + b, 0) : null;
    // A balance entered during this month counts as "recorded" for it.
    const enteredThisMonth = snapshots.some(
      (snap) => snap.takenAt <= endOfMonth && snap.takenAt >= new Date(`${r.from}T00:00:00.000Z`),
    );
    const typed = overrides.find((o) => o.month === r.month)?.amount ?? null;

    return {
      month: r.month,
      from: r.from,
      to: r.to,
      income,
      expenses,
      billed,
      netWorth: typed ?? atEnd,
      recorded: typed !== null || enteredThisMonth,
      edited: typed !== null,
      // Card purchases already lower net worth (the card balance goes negative); paying the bill is
      // only a transfer, so bills are left out and spending is counted when it happens.
      saved: income - expenses,
      chainSaved,
      scheduledIncome: sumOf("IN"),
      scheduledFixed: sumOf("OUT"),
      scheduled,
      byCategory: [...byCategory.entries()]
        .map(([categoryId, amount]) => ({ categoryId, amount }))
        .sort((a, b) => b.amount - a.amount),
    };
  });

  // Work backwards from the newest known net worth: last month's end = this month's end minus what
  // was saved this month. A month you recorded (or typed) resets the chain to the real number.
  const out: HistoryReport["months"] = [];
  // Before you started recording any spending, "saved" is unknown (income alone would claim you kept
  // all of it), so the chain stops there instead of inventing a huge climb from nothing.
  const firstSpendingIdx = result.findIndex((m) => m.expenses > 0);
  let next: number | null = null;
  let nextSaved: number | null = null;
  for (let i = result.length - 1; i >= 0; i--) {
    const m = result[i];
    if (!m) continue;
    const { recorded, edited, chainSaved, ...rest } = m;
    const isLast = i === result.length - 1;
    let netWorth: number | null;
    let netWorthSource: "recorded" | "estimated" | null;
    if (isLast || recorded) {
      netWorth = m.netWorth;
      netWorthSource = netWorth === null ? null : "recorded";
    } else if (next !== null && nextSaved !== null) {
      netWorth = next - nextSaved;
      netWorthSource = "estimated";
    } else {
      netWorth = null;
      netWorthSource = null;
    }
    out.unshift({ ...rest, netWorth, netWorthSource, netWorthEdited: edited });
    next = netWorth;
    nextSaved = firstSpendingIdx !== -1 && i >= firstSpendingIdx ? chainSaved : null;
  }
  return { currency: cur, months: out };
}

/** "My net worth at the end of that month was this": it wins over the estimate. */
export async function setNetWorth(
  userId: string,
  month: string,
  input: SetNetWorthInput,
): Promise<void> {
  await prisma.netWorthOverride.upsert({
    where: { userId_month_currency: { userId, month, currency: input.currency } },
    create: { userId, month, currency: input.currency, amount: input.amount },
    update: { amount: input.amount },
  });
}

export async function clearNetWorth(
  userId: string,
  month: string,
  currency: CurrencyCode,
): Promise<void> {
  await prisma.netWorthOverride.deleteMany({ where: { userId, month, currency } });
}

/** What can still be spent this month once the money still to arrive and the payments still due are counted. */
export async function monthForecast(
  userId: string,
  currency?: CurrencyCode,
): Promise<MonthForecast> {
  const settings = await userSettings(userId);
  const cur = currency ?? (settings.mainCurrency as CurrencyCode);
  const today = todayUtc();
  const month = budgetMonthOf(today, settings.monthStartDay);
  const { from, to } = monthRange(month, settings.monthStartDay);

  const [accounts, snapshots, scheduled, bills, spent] = await Promise.all([
    prisma.account.findMany({
      where: { userId, currency: cur, includeInTotal: true, archived: false },
      select: { id: true, kind: true },
    }),
    prisma.balanceSnapshot.findMany({
      where: { userId, account: { currency: cur, includeInTotal: true, archived: false } },
      orderBy: { takenAt: "asc" },
      select: { accountId: true, amount: true },
    }),
    scheduledBetween(userId, cur, from, to),
    prisma.bill.findMany({
      where: {
        userId,
        status: { not: "PAID" },
        paymentDate: { lte: toDate(to) },
        account: { currency: cur },
      },
      select: { paymentDate: true, totalAmount: true, account: { select: { name: true } } },
      orderBy: { paymentDate: "asc" },
    }),
    prisma.transaction.aggregate({
      where: {
        userId,
        direction: "OUT",
        account: { currency: cur },
        date: { gte: toDate(from), lte: toDate(today < to ? today : to) },
      },
      _sum: { amount: true },
    }),
  ]);

  // Latest balance per account; cards are left out because their bills are counted separately.
  const latest = new Map<string, number>();
  for (const snap of snapshots) latest.set(snap.accountId, snap.amount);
  const cardIds = new Set(accounts.filter((a) => a.kind === "CREDIT_CARD").map((a) => a.id));
  const cashNow = [...latest.entries()]
    .filter(([id]) => !cardIds.has(id))
    .reduce((sum, [, amount]) => sum + amount, 0);

  // A payment dated today is assumed to be in your balance already.
  const ahead = scheduled
    .filter((p) => p.date > today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const upcomingIncome = ahead
    .filter((p) => p.direction === "IN")
    .map((p) => ({ name: p.name, date: p.date, amount: p.amount }));
  const upcomingFixed = ahead
    .filter((p) => p.direction === "OUT")
    .map((p) => ({ name: p.name, date: p.date, amount: p.amount }));
  // Unpaid statements, including overdue ones: they still have to leave the bank.
  const upcomingBills = bills.map((b) => ({
    name: b.account.name,
    date: b.paymentDate.toISOString().slice(0, 10),
    amount: b.totalAmount,
  }));

  const sum = (list: { amount: number }[]) => list.reduce((t, x) => t + x.amount, 0);
  const projectedEnd = cashNow + sum(upcomingIncome) - sum(upcomingFixed) - sum(upcomingBills);
  const daysLeft = Math.max(1, daysBetween(today, to) + 1);

  return {
    currency: cur,
    month,
    from,
    to,
    today,
    daysLeft,
    cashNow,
    upcomingIncome,
    upcomingFixed,
    upcomingBills,
    projectedEnd,
    perDay: projectedEnd > 0 ? Math.floor(projectedEnd / daysLeft) : 0,
    spentSoFar: spent._sum.amount ?? 0,
  };
}
