import { z } from "zod";

import { type Direction, DIRECTIONS } from "./category.js";
import type { CurrencyCode } from "./currency.js";

export const FREQUENCIES = ["MONTHLY", "YEARLY", "WEEKLY"] as const;
export type Frequency = (typeof FREQUENCIES)[number];

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use the format YYYY-MM");

const fields = {
  name: z.string().trim().min(1, "Name is required").max(50),
  amount: z
    .number()
    .int("Amount must be a whole number of the smallest unit")
    .positive("Amount must be more than 0")
    .max(2147483647),
  direction: z.enum(DIRECTIONS),
  frequency: z.enum(FREQUENCIES),
  /** MONTHLY / YEARLY: day of the month (1-31). A short month uses its last day. */
  dayOfMonth: z.number().int().min(1).max(31).nullish(),
  /** YEARLY: month (1-12). */
  monthOfYear: z.number().int().min(1).max(12).nullish(),
  /** WEEKLY: 0 = Sunday ... 6 = Saturday. */
  dayOfWeek: z.number().int().min(0).max(6).nullish(),
  accountId: z.string().min(1, "Choose an account"),
  categoryId: z.string().min(1).nullish(),
  active: z.boolean().optional(),
  /** First month it applies to. Omitted = from before you started tracking. */
  startMonth: month.nullish(),
  /** Last month it applies to. Omitted = still going. */
  endMonth: month.nullish(),
};

type Shape = {
  frequency?: Frequency | undefined;
  dayOfMonth?: number | null | undefined;
  monthOfYear?: number | null | undefined;
  dayOfWeek?: number | null | undefined;
};

/** Each frequency needs its own day fields; checked on create (and on update when sent together). */
function checkSchedule(v: Shape, ctx: z.RefinementCtx): void {
  const missing = (field: string, message: string) => {
    ctx.addIssue({ code: "custom", path: [field], message });
  };
  if (v.frequency === "WEEKLY" && (v.dayOfWeek === null || v.dayOfWeek === undefined)) {
    missing("dayOfWeek", "Choose a weekday");
  }
  if (
    (v.frequency === "MONTHLY" || v.frequency === "YEARLY") &&
    (v.dayOfMonth === null || v.dayOfMonth === undefined)
  ) {
    missing("dayOfMonth", "Choose a day of the month");
  }
  if (v.frequency === "YEARLY" && (v.monthOfYear === null || v.monthOfYear === undefined)) {
    missing("monthOfYear", "Choose a month");
  }
}

/** A period that ends before it starts makes no sense. */
function checkPeriod(
  v: { startMonth?: string | null | undefined; endMonth?: string | null | undefined },
  ctx: z.RefinementCtx,
): void {
  if (v.startMonth && v.endMonth && v.endMonth < v.startMonth) {
    ctx.addIssue({
      code: "custom",
      path: ["endMonth"],
      message: "The end can't be before the start",
    });
  }
}

export const createRecurringSchema = z
  .object(fields)
  .superRefine(checkSchedule)
  .superRefine(checkPeriod);

export const updateRecurringSchema = z
  .object(fields)
  .partial()
  .superRefine((v, ctx) => {
    if (Object.keys(v).length === 0)
      ctx.addIssue({ code: "custom", message: "Send at least one field to update" });
    if (v.frequency !== undefined) checkSchedule(v, ctx);
    checkPeriod(v, ctx);
  });

/**
 * "My job changed": the current item ends the month before `fromMonth`, and a copy starts on
 * `fromMonth` with whatever you change (pay day, amount, name).
 */
export const changeRecurringSchema = z.object({
  fromMonth: month,
  amount: fields.amount.optional(),
  dayOfMonth: fields.dayOfMonth,
  name: fields.name.optional(),
});
export type ChangeRecurringInput = z.infer<typeof changeRecurringSchema>;

export const recurringMonthParamsSchema = z.object({ id: z.string().min(1), month });
/** What actually came in/went out in one month, when it differed from the usual amount. */
export const setOverrideSchema = z.object({ amount: fields.amount });
export type SetOverrideInput = z.infer<typeof setOverrideSchema>;

export type CreateRecurringInput = z.infer<typeof createRecurringSchema>;
export type UpdateRecurringInput = z.infer<typeof updateRecurringSchema>;

export type RecurringItem = {
  id: string;
  name: string;
  amount: number;
  /** The account's currency. */
  currency: CurrencyCode;
  direction: Direction;
  frequency: Frequency;
  dayOfMonth: number | null;
  monthOfYear: number | null;
  dayOfWeek: number | null;
  accountId: string;
  categoryId: string | null;
  active: boolean;
  startMonth: string | null;
  endMonth: string | null;
  /** Months where the real amount differed from `amount`. */
  overrides: { month: string; amount: number }[];
  /** Next date it falls due, from today on (YYYY-MM-DD). null = it has ended. */
  nextDue: string | null;
  /** What that next payment will be (the usual amount, or an adjusted one for that month). */
  nextAmount: number | null;
};
