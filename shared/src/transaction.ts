import { z } from "zod";

import { type Direction, DIRECTIONS } from "./category.js";
import { CURRENCY_CODES, type CurrencyCode } from "./currency.js";

export const PAYMENT_TYPES = ["ONE_TIME", "INSTALLMENT", "REVOLVING"] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD");
// Integer in the account's smallest unit; the sign lives in `direction`, so it is always positive.
const positiveMoney = z
  .number()
  .int("Amount must be a whole number of the smallest unit")
  .positive("Amount must be more than 0")
  .max(2147483647);
const tag = z
  .string()
  .trim()
  .min(1)
  .max(30)
  .regex(/^[^#\s]+$/, "Tags have no spaces or #");

export const splitSchema = z.object({ categoryId: z.string().min(1), amount: positiveMoney });

const transactionFields = {
  accountId: z.string().min(1, "Choose an account"),
  date: dateString,
  merchant: z.string().trim().min(1, "Merchant is required").max(100),
  amount: positiveMoney,
  direction: z.enum(DIRECTIONS),
  categoryId: z.string().min(1).nullish(),
  paymentType: z.enum(PAYMENT_TYPES).optional(),
  installmentNo: z.number().int().min(1).nullish(),
  installmentTotal: z.number().int().min(2).nullish(),
  // Foreign purchase details as printed on the statement. Information only: never used to convert.
  originalAmount: positiveMoney.nullish(),
  originalCurrency: z.enum(CURRENCY_CODES).nullish(),
  fxRate: z.number().positive().nullish(),
  fxDate: dateString.nullish(),
  tags: z.array(tag).max(10, "At most 10 tags").optional(),
  note: z.string().trim().max(500).nullish(),
  /** Two or more parts that add up to `amount`. Empty/omitted = not split. */
  splits: z
    .array(splitSchema)
    .refine((s) => s.length === 0 || s.length >= 2, "A split needs at least 2 parts")
    .optional(),
};

export const createTransactionSchema = z.object(transactionFields);

export const updateTransactionSchema = z
  .object(transactionFields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Send at least one field to update");

export const listTransactionsQuerySchema = z.object({
  from: dateString.optional(),
  to: dateString.optional(),
  accountId: z.string().min(1).optional(),
  categoryId: z.string().min(1).optional(),
  tag: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;

export type Transaction = {
  id: string;
  accountId: string;
  /** The account's currency: the amount is always in this currency. */
  currency: CurrencyCode;
  date: string;
  merchant: string;
  amount: number;
  direction: Direction;
  categoryId: string | null;
  paymentType: PaymentType;
  installmentNo: number | null;
  installmentTotal: number | null;
  originalAmount: number | null;
  originalCurrency: CurrencyCode | null;
  fxRate: number | null;
  fxDate: string | null;
  tags: string[];
  note: string | null;
  splits: { categoryId: string; amount: number }[];
};
