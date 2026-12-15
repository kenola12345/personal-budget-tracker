import { z } from "zod";

import { CURRENCY_CODES, type CurrencyCode } from "./currency.js";

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use the format YYYY-MM");

export const monthlyReportQuerySchema = z.object({
  /** Budget month (follows the user's month start day). Omitted = the current one. */
  month: month.optional(),
  /** Reports are per currency and never mixed. Omitted = the main currency. */
  currency: z.enum(CURRENCY_CODES).optional(),
});

export const trendQuerySchema = z.object({
  months: z.coerce.number().int().min(1).max(12).default(6),
  currency: z.enum(CURRENCY_CODES).optional(),
});

export type MonthlyReport = {
  month: string;
  from: string;
  to: string;
  currency: CurrencyCode;
  /** Recorded income plus scheduled (recurring) income. */
  income: number;
  /** Recorded spending plus scheduled (recurring) payments. */
  expenses: number;
  /** Expenses by top-level category (subcategories roll up; splits count by part). null = uncategorised. */
  byCategory: { categoryId: string | null; amount: number }[];
};

export type TrendPoint = { month: string; income: number; expenses: number };
export type TrendReport = { currency: CurrencyCode; points: TrendPoint[] };

export const historyQuerySchema = z.object({
  months: z.coerce.number().int().min(1).max(24).default(12),
  currency: z.enum(CURRENCY_CODES).optional(),
});

export const netWorthParamsSchema = z.object({ month });
export const setNetWorthSchema = z.object({
  currency: z.enum(CURRENCY_CODES),
  /** Smallest unit; can be negative when you owe more than you own. */
  amount: z.number().int().min(-2147483647).max(2147483647),
});
export const clearNetWorthQuerySchema = z.object({ currency: z.enum(CURRENCY_CODES) });
export type SetNetWorthInput = z.infer<typeof setNetWorthSchema>;

/** One budget month in the history: what came in, went out, was billed to cards, and net worth at its end. */
export type HistoryMonth = {
  month: string;
  from: string;
  to: string;
  income: number;
  expenses: number;
  /** Card bills whose payment date falls in this month. */
  billed: number;
  /** Sum of the latest balance of every account counted in totals, at the end of the month. null = no balances yet. */
  netWorth: number | null;
  /**
   * recorded = you typed it (or it is your current balance); estimated = worked backwards from the next
   * known net worth using income and spending; null = nothing to work from yet.
   */
  netWorthSource: "recorded" | "estimated" | null;
  /** The recorded value was typed in for this month (so it can be reset to the estimate). */
  netWorthEdited: boolean;
  /** Income (recorded and scheduled) minus spending (recorded and scheduled). Negative = you spent more than came in. */
  saved: number;
  /** Salary and other income that was scheduled for this month (adjusted amounts applied). */
  scheduledIncome: number;
  /** Rent, subscriptions and other fixed costs scheduled for this month. */
  scheduledFixed: number;
  /** Each scheduled payment of the month, so you can see the date and amount behind the totals. */
  scheduled: {
    id: string;
    name: string;
    direction: "IN" | "OUT";
    categoryId: string | null;
    date: string;
    amount: number;
    adjusted: boolean;
  }[];
  byCategory: { categoryId: string | null; amount: number }[];
};
export type HistoryReport = { currency: CurrencyCode; months: HistoryMonth[] };

export const forecastQuerySchema = z.object({
  currency: z.enum(CURRENCY_CODES).optional(),
  /** How much you want to keep this month, in the smallest unit. */
  goal: z.coerce.number().int().min(0).max(2147483647).default(0),
});

type Item = { name: string; date: string; amount: number };

/**
 * A plan for the current budget month, built from the income of that month (not from what is in the bank):
 * income - fixed payments - card bills leaving the bank - what you want to save = what you can spend.
 */
export type MonthForecast = {
  currency: CurrencyCode;
  month: string;
  from: string;
  to: string;
  today: string;
  /** Days from today to the last day of the month, today included. */
  daysLeft: number;
  /** Recorded and scheduled income of the month, with whether each has arrived yet. */
  income: (Item & { received: boolean })[];
  incomeTotal: number;
  /** Rent, subscriptions and other recurring payments of the month. */
  fixed: Item[];
  fixedTotal: number;
  /** Card statements that leave your bank this month. */
  bills: Item[];
  billsTotal: number;
  savingsGoal: number;
  /** income - fixed - bills - goal: the month's budget for everyday spending. */
  budget: number;
  /** Everyday spending paid straight away this month (cash, bank, e-money). Card purchases are billed later. */
  spentSoFar: number;
  /** budget - spentSoFar. Negative = over budget, and the savings goal is at risk. */
  remaining: number;
  /** remaining spread over the days left; 0 when nothing is left. */
  perDay: number;
  /** What you would keep if you spend no more than the budget; falls below the goal when you overspend. */
  projectedSavings: number;
};
