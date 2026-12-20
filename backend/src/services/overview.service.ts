import {
  CATEGORIES,
  type CategoryKey,
  type CategoryTotal,
  type DaySummary,
  type MerchantTotal,
  type MonthTotal,
  type Overview,
} from "@template/shared";

import { fromDate, monthRange, shiftMonth, toDate, todayJst } from "../lib/dates.js";
import { prisma } from "../lib/prisma.js";
import { listAccounts } from "./accounts.service.js";

const LITTLE = 1000;
const MONTHS_SHOWN = 6;

/** Everything the home screen and the insights page show for one month, in one query round. */
export async function overview(userId: string, requested?: string): Promise<Overview> {
  const today = todayJst();
  const month = requested ?? today.slice(0, 7);
  const { from, to } = monthRange(month);
  const firstMonth = shiftMonth(month, MONTHS_SHOWN - 1);
  const window = { gte: toDate(monthRange(firstMonth).from), lte: toDate(to) };

  const [accounts, expenses, incomes] = await Promise.all([
    listAccounts(userId),
    prisma.expense.findMany({ where: { userId, date: window } }),
    prisma.income.findMany({ where: { userId, date: window } }),
  ]);

  // ---- the last six months, for the bars ----
  const totals = new Map<string, MonthTotal>();
  for (let i = MONTHS_SHOWN - 1; i >= 0; i--) {
    const m = shiftMonth(month, i);
    totals.set(m, { month: m, income: 0, spent: 0 });
  }
  for (const e of expenses) {
    const t = totals.get(fromDate(e.date).slice(0, 7));
    if (t) t.spent += e.amount;
  }
  for (const i of incomes) {
    const t = totals.get(fromDate(i.date).slice(0, 7));
    if (t) t.income += i.amount;
  }

  // ---- this month ----
  const inMonth = (iso: string): boolean => iso >= from && iso <= to;
  const mine = expenses.map((e) => ({ ...e, iso: fromDate(e.date) })).filter((e) => inMonth(e.iso));
  const income = incomes
    .map((i) => ({ ...i, iso: fromDate(i.date) }))
    .filter((i) => inMonth(i.iso));

  const days = new Map<string, DaySummary & { perCategory: Map<CategoryKey, number> }>();
  const dayOf = (date: string) => {
    let d = days.get(date);
    if (!d) {
      d = { date, spent: 0, income: 0, count: 0, categories: [], perCategory: new Map() };
      days.set(date, d);
    }
    return d;
  };
  const byCategory = new Map<CategoryKey, CategoryTotal>();
  const byMerchant = new Map<string, MerchantTotal>();
  const weekdays = [0, 0, 0, 0, 0, 0, 0];
  let spent = 0;
  let littleCount = 0;
  let littleAmount = 0;

  for (const e of mine) {
    const category = e.category as CategoryKey;
    spent += e.amount;
    const day = dayOf(e.iso);
    day.spent += e.amount;
    day.count += 1;
    day.perCategory.set(category, (day.perCategory.get(category) ?? 0) + e.amount);

    const c = byCategory.get(category) ?? { category, amount: 0, count: 0 };
    c.amount += e.amount;
    c.count += 1;
    byCategory.set(category, c);

    const m = byMerchant.get(e.merchant) ?? { merchant: e.merchant, amount: 0, count: 0 };
    m.amount += e.amount;
    m.count += 1;
    byMerchant.set(e.merchant, m);

    weekdays[e.date.getUTCDay()] = (weekdays[e.date.getUTCDay()] ?? 0) + e.amount;
    if (e.amount < LITTLE) {
      littleCount += 1;
      littleAmount += e.amount;
    }
  }
  let incomeTotal = 0;
  for (const i of income) {
    incomeTotal += i.amount;
    dayOf(i.iso).income += i.amount;
  }

  const daySummaries = [...days.values()]
    .map(({ perCategory, ...day }): DaySummary => ({
      ...day,
      categories: [...perCategory.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map(([key]) => key),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const biggest = [...daySummaries].sort((a, b) => b.spent - a.spent)[0];
  const elapsed = today < from ? 1 : today > to ? Number(to.slice(8)) : Number(today.slice(8));
  const sortedCategories = [...byCategory.values()].sort((a, b) => b.amount - a.amount);

  return {
    month,
    from,
    to,
    today,
    totalBalance: accounts.reduce((sum, a) => sum + a.balance, 0),
    accounts,
    income: incomeTotal,
    spent,
    saved: incomeTotal - spent,
    days: daySummaries,
    byCategory: sortedCategories,
    topMerchants: [...byMerchant.values()].sort((a, b) => b.amount - a.amount).slice(0, 5),
    habits: CATEGORIES.filter((c) => c.habit)
      .map((c) => byCategory.get(c.key) ?? { category: c.key, amount: 0, count: 0 })
      .sort((a, b) => b.amount - a.amount),
    littleBuys: { count: littleCount, amount: littleAmount },
    biggestDay: biggest && biggest.spent > 0 ? { date: biggest.date, amount: biggest.spent } : null,
    weekdays,
    perDay: Math.round(spent / elapsed),
    months: [...totals.values()],
  };
}
