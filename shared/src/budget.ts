import { z } from "zod";

import { CURRENCY_CODES, type CurrencyCode } from "./currency.js";

const limit = z
  .number()
  .int("Amount must be a whole number of the smallest unit")
  .positive("Limit must be more than 0")
  .max(2147483647);

export const createBudgetSchema = z.object({
  /** null / omitted = an overall budget for all spending. */
  categoryId: z.string().min(1).nullish(),
  /** Omitted = your main currency. */
  currency: z.enum(CURRENCY_CODES).optional(),
  limit,
  rollover: z.boolean().optional(),
});
export type CreateBudgetInput = z.infer<typeof createBudgetSchema>;

export const updateBudgetSchema = z
  .object({ limit: limit.optional(), rollover: z.boolean().optional() })
  .refine((v) => Object.keys(v).length > 0, "Send at least one field to update");
export type UpdateBudgetInput = z.infer<typeof updateBudgetSchema>;

export type BudgetState = "ok" | "warn" | "over";

/** One budget with how much of this month's limit is used. */
export type BudgetProgress = {
  id: string;
  categoryId: string | null;
  /** null = the overall budget. */
  categoryName: string | null;
  currency: CurrencyCode;
  limit: number;
  rollover: boolean;
  /** Unspent money from last month, added when rollover is on. */
  carried: number;
  spent: number;
  /** limit + carried - spent. Negative = over budget. */
  left: number;
  /** spent as a share of limit + carried, rounded. Can be above 100. */
  percent: number;
  /** ok under 75%, warn from 75%, over above 100%. */
  state: BudgetState;
  daysLeft: number;
};

export type BudgetsOverview = {
  month: string;
  from: string;
  to: string;
  budgets: BudgetProgress[];
};
