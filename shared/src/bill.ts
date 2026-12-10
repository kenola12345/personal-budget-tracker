import { z } from "zod";

import type { CurrencyCode } from "./currency.js";

export const BILL_STATUSES = ["UPCOMING", "PAID", "OVERDUE"] as const;
export type BillStatus = (typeof BILL_STATUSES)[number];

/** Optional: pay from a different bank account than the card's linked one. */
export const payBillSchema = z.object({ fromAccountId: z.string().min(1).optional() });
export type PayBillInput = z.infer<typeof payBillSchema>;

export const listBillsQuerySchema = z.object({
  status: z.enum(BILL_STATUSES).optional(),
});

export type BillBreakdownItem = { key: string | null; amount: number };

export type Bill = {
  id: string;
  accountId: string;
  accountName: string;
  currency: CurrencyCode;
  /** The bank account that pays this card, if one is linked. */
  linkedAccountId: string | null;
  paymentDate: string;
  /** Amount due, as printed on the statement. */
  totalAmount: number;
  /** PAID is stored; OVERDUE is worked out from the payment date. */
  status: BillStatus;
  /** Days until the payment date. Negative when it has passed. */
  daysUntil: number;
  paidAt: string | null;
  /** Imported spending behind this bill, by category id (null = uncategorised). */
  byCategory: BillBreakdownItem[];
  /** Top merchants behind this bill. */
  byMerchant: BillBreakdownItem[];
};
