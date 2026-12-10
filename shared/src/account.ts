import { z } from "zod";

import { CURRENCY_CODES, type CurrencyCode } from "./currency.js";

export const ACCOUNT_KINDS = ["BANK", "EMONEY", "CASH", "CREDIT_CARD", "SAVINGS", "OTHER"] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

export const idParamSchema = z.object({ id: z.string().min(1) });

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a color like #3B82F6");
// Money is an integer in the currency's smallest unit (yen, cents). Never a float.
const money = z
  .number()
  .int("Amount must be a whole number of the smallest unit")
  .min(-2147483648)
  .max(2147483647); // fits a Postgres INT column

export const createAccountSchema = z.object({
  kind: z.enum(ACCOUNT_KINDS),
  /** The user's own kind name, e.g. "Crypto" or "Points". Shown instead of the built-in kind. */
  customKindLabel: z.string().trim().min(1).max(30).nullish(),
  name: z.string().trim().min(1, "Name is required").max(50, "Name must be 50 characters or less"),
  institution: z.string().trim().max(50).nullish(),
  /** Omitted = the user's main currency. */
  currency: z.enum(CURRENCY_CODES).optional(),
  groupId: z.string().min(1).nullish(),
  /** Cards: the bank account that pays the bill. */
  linkedAccountId: z.string().min(1).nullish(),
  closingDay: z.number().int().min(1).max(31).nullish(),
  paymentDay: z.number().int().min(1).max(31).nullish(),
  color: hexColor.optional(),
  icon: z.string().trim().min(1).max(8).optional(),
  includeInTotal: z.boolean().optional(),
  includeInForecast: z.boolean().optional(),
  /** Optional first balance snapshot, in the account's currency. */
  initialBalance: money.optional(),
});

// The currency is fixed once created: old snapshots would silently change meaning.
export const updateAccountSchema = createAccountSchema
  .omit({ currency: true, initialBalance: true })
  .partial()
  .extend({ archived: z.boolean().optional() })
  .refine((value) => Object.keys(value).length > 0, "Send at least one field to update");

export const reorderAccountsSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(500),
});

export const recordBalanceSchema = z.object({ amount: money });

export const groupInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(30, "Name must be 30 characters or less"),
});

export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type ReorderAccountsInput = z.infer<typeof reorderAccountsSchema>;
export type RecordBalanceInput = z.infer<typeof recordBalanceSchema>;
export type GroupInput = z.infer<typeof groupInputSchema>;

export type AccountGroup = { id: string; name: string; sortOrder: number };

export type Account = {
  id: string;
  groupId: string | null;
  kind: AccountKind;
  customKindLabel: string | null;
  name: string;
  institution: string | null;
  currency: CurrencyCode;
  color: string;
  icon: string;
  sortOrder: number;
  includeInTotal: boolean;
  includeInForecast: boolean;
  archived: boolean;
  linkedAccountId: string | null;
  closingDay: number | null;
  paymentDay: number | null;
  /** Latest snapshot in the account's own currency (smallest unit), or null if never recorded. */
  balance: number | null;
  balanceAt: string | null;
};

export type BalanceSnapshot = { id: string; accountId: string; amount: number; takenAt: string };

/** One total per currency. Currencies are never added together. */
export type CurrencyTotal = { currency: CurrencyCode; amount: number };

export type BalancesSummary = {
  accounts: Account[];
  groups: AccountGroup[];
  totals: CurrencyTotal[];
};

export type CurrencyInfo = { code: CurrencyCode; decimals: number };
