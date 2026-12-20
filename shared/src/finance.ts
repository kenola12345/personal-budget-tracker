import { z } from "zod";

// Everything is in yen. No other currency, no conversion: the statements already show yen.

/** Spending categories. `habit` ones are the ones worth watching: the money that leaks away unnoticed. */
export const CATEGORIES = [
  { key: "delivery", label: "Delivery", emoji: "🛵", habit: true },
  { key: "convenience", label: "Convenience stores", emoji: "🏪", habit: true },
  { key: "cafe", label: "Cafés & drinks", emoji: "☕", habit: true },
  { key: "eating-out", label: "Eating out", emoji: "🍽️", habit: true },
  { key: "groceries", label: "Groceries", emoji: "🛒", habit: false },
  { key: "transport", label: "Transport", emoji: "🚆", habit: false },
  { key: "shopping", label: "Shopping", emoji: "🛍️", habit: false },
  { key: "health", label: "Health", emoji: "💊", habit: false },
  { key: "fun", label: "Fun", emoji: "🎬", habit: false },
  { key: "subscriptions", label: "Subscriptions", emoji: "📺", habit: false },
  { key: "apartment", label: "Apartment", emoji: "🏠", habit: false },
  { key: "bills", label: "Bills", emoji: "💡", habit: false },
  { key: "investing", label: "Investing", emoji: "💰", habit: false },
  { key: "other", label: "Other", emoji: "🧾", habit: false },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]["key"];
export const CATEGORY_KEYS = CATEGORIES.map((c) => c.key) as [CategoryKey, ...CategoryKey[]];

export function categoryOf(key: string): (typeof CATEGORIES)[number] {
  return (
    CATEGORIES.find((c) => c.key === key) ?? CATEGORIES[CATEGORIES.length - 1] ?? CATEGORIES[0]
  );
}

const yen = z
  .number("Enter an amount")
  .int("Use whole yen")
  .max(2_000_000_000, "That is too large");
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date");
export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM");

export const idParamSchema = z.object({ id: z.string().min(1) });
export const monthQuerySchema = z.object({ month: monthSchema.optional() });

// ---- balances ----
export const ACCOUNT_KINDS = ["CHECKING", "SAVINGS", "CASH", "OTHER"] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

export const createAccountSchema = z.object({
  name: z.string().trim().min(1, "Give it a name").max(50),
  kind: z.enum(ACCOUNT_KINDS).default("CHECKING"),
  balance: yen.default(0),
});
export const updateAccountSchema = z
  .object({
    name: z.string().trim().min(1, "Give it a name").max(50).optional(),
    kind: z.enum(ACCOUNT_KINDS).optional(),
    balance: yen.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Send at least one field");
export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;

export type Account = {
  id: string;
  name: string;
  kind: AccountKind;
  balance: number;
  /** When the balance was last typed in. */
  updatedAt: string;
};

// ---- spending ----
export const EXPENSE_SOURCES = ["YOKOHAMA", "PAYPAY", "OTHER"] as const;
export type ExpenseSource = (typeof EXPENSE_SOURCES)[number];

export const createExpenseSchema = z.object({
  date,
  merchant: z.string().trim().min(1, "What was it?").max(120),
  amount: yen.positive("Amount must be more than 0"),
  category: z.enum(CATEGORY_KEYS).optional(),
  note: z.string().trim().max(200).optional(),
});
export const updateExpenseSchema = z
  .object({
    date: date.optional(),
    merchant: z.string().trim().min(1, "What was it?").max(120).optional(),
    amount: yen.positive("Amount must be more than 0").optional(),
    category: z.enum(CATEGORY_KEYS).optional(),
    note: z.string().trim().max(200).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Send at least one field");
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;

export type Expense = {
  id: string;
  date: string;
  merchant: string;
  amount: number;
  source: ExpenseSource;
  category: CategoryKey;
  note: string | null;
};

// ---- income ----
export const createIncomeSchema = z.object({
  date,
  label: z.string().trim().min(1).max(50).default("Salary"),
  amount: yen.positive("Amount must be more than 0"),
});
export const updateIncomeSchema = z
  .object({
    date: date.optional(),
    label: z.string().trim().min(1).max(50).optional(),
    amount: yen.positive("Amount must be more than 0").optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Send at least one field");
export type CreateIncomeInput = z.infer<typeof createIncomeSchema>;
export type UpdateIncomeInput = z.infer<typeof updateIncomeSchema>;

export type Income = { id: string; date: string; label: string; amount: number };

// ---- pasted statements ----
export const importSchema = z.object({ text: z.string().min(1, "Paste a statement").max(200_000) });
export type ImportInput = z.infer<typeof importSchema>;

export type ParsedRow = { date: string; merchant: string; amount: number };
export type ParsedStatement = { source: Exclude<ExpenseSource, "OTHER">; rows: ParsedRow[] };

export type ImportResult = {
  source: ExpenseSource;
  /** Rows found in the paste. */
  found: number;
  added: number;
  /** Already imported before: pasting the same statement twice is safe. */
  skipped: number;
  /** Sum of the rows that were added. */
  addedAmount: number;
  /** Earliest and latest purchase date in the paste, so the app can show that month. */
  firstDate: string;
  lastDate: string;
};

// ---- the overview behind the home screen and insights ----
export type DaySummary = {
  date: string;
  spent: number;
  income: number;
  count: number;
  /** The two biggest categories of the day, for the calendar icons. */
  categories: CategoryKey[];
};

export type CategoryTotal = { category: CategoryKey; amount: number; count: number };
export type MerchantTotal = { merchant: string; amount: number; count: number };
export type MonthTotal = { month: string; income: number; spent: number };

export type Overview = {
  month: string;
  from: string;
  to: string;
  today: string;
  totalBalance: number;
  accounts: Account[];
  income: number;
  spent: number;
  /** income - spent. Negative = you spent more than you earned. */
  saved: number;
  /** Only days that have something in them. */
  days: DaySummary[];
  /** Biggest first. */
  byCategory: CategoryTotal[];
  topMerchants: MerchantTotal[];
  /** Habit categories (delivery, convenience stores...), biggest first, including ones at zero. */
  habits: CategoryTotal[];
  littleBuys: { count: number; amount: number };
  biggestDay: { date: string; amount: number } | null;
  /** Spent on each weekday, Sunday first. */
  weekdays: number[];
  /** Average per day so far this month. */
  perDay: number;
  /** The last six months including this one, oldest first. */
  months: MonthTotal[];
};
