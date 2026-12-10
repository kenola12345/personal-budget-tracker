import { z } from "zod";

import type { BillStatus } from "./bill.js";
import type { CurrencyCode } from "./currency.js";
import type { Transaction } from "./transaction.js";

export const statementsQuerySchema = z.object({
  /** How many combined statements to return, newest first. */
  limit: z.coerce.number().int().min(1).max(50).default(12),
  /** How many recent months of non-statement ("manual") transactions to group. */
  manualMonths: z.coerce.number().int().min(0).max(12).default(3),
});
export type StatementsQuery = z.infer<typeof statementsQuerySchema>;

/** Change when a bill leaves the bank (the user knows better than the statement). */
export const updateBillSchema = z.object({
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD"),
});
export type UpdateBillInput = z.infer<typeof updateBillSchema>;

/** One transaction's share of a division. A split transaction appears once per part. */
export type DivisionEntry = { transaction: Transaction; amount: number };

/**
 * A category with its subcategories and transactions: statement -> category -> subcategory -> transaction.
 * `categoryId: null` is the "Uncategorised" division.
 */
export type Division = {
  categoryId: string | null;
  amount: number;
  /** Transactions filed directly under this category (not under a subcategory). */
  entries: DivisionEntry[];
  children: Division[];
};

export type StatementCard = {
  billId: string;
  accountId: string;
  accountName: string;
  totalAmount: number;
  status: BillStatus;
};

/** Every card bill paid from the same bank on the same day, combined into one. */
export type Statement = {
  key: string;
  bankAccountId: string | null;
  bankName: string | null;
  currency: CurrencyCode;
  /** The day the money leaves the bank. */
  paymentDate: string;
  status: BillStatus;
  daysUntil: number;
  total: number;
  transactionCount: number;
  cards: StatementCard[];
  divisions: Division[];
};

/** Transactions that did not come from a statement, grouped by month. */
export type ManualGroup = {
  key: string;
  month: string;
  currency: CurrencyCode;
  spent: number;
  received: number;
  transactionCount: number;
  divisions: Division[];
  income: Transaction[];
};

export type StatementsOverview = { statements: Statement[]; manual: ManualGroup[] };
