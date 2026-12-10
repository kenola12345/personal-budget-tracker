import { z } from "zod";

import { PAYMENT_TYPES, type PaymentType } from "./transaction.js";

export const importPreviewBodySchema = z.object({
  accountId: z.string().min(1, "Choose an account"),
  // Statements are a few KB; the cap just stops someone pasting a book.
  text: z.string().min(1, "Paste a statement").max(90_000, "That text is too long"),
});

/** The user's edits to one previewed row, matched by its position in the parsed statement. */
export const importRowEditSchema = z.object({
  index: z.number().int().min(0),
  include: z.boolean(),
  merchant: z.string().trim().min(1).max(100).optional(),
  categoryId: z.string().min(1).nullish(),
  tags: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(30)
        .regex(/^[^#\s]+$/),
    )
    .max(10)
    .optional(),
});

export const importSaveBodySchema = importPreviewBodySchema.extend({
  rows: z.array(importRowEditSchema).max(1000),
  /** The day the money leaves the bank. Omitted = the date printed on the statement. */
  paymentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD")
    .optional(),
  /**
   * An old statement: the bill is recorded as already paid, so it shows in your history without
   * touching today's balances (what you typed on the Balances page is the truth).
   */
  alreadyPaid: z.boolean().optional(),
});

export const createCategoryRuleSchema = z.object({
  matchText: z.string().trim().min(1, "Text to match is required").max(100),
  matchType: z.enum(["contains", "regex"]).default("contains"),
  categoryId: z.string().min(1),
});

export type ImportPreviewBody = z.infer<typeof importPreviewBodySchema>;
export type ImportRowEdit = z.infer<typeof importRowEditSchema>;
export type ImportSaveBody = z.infer<typeof importSaveBodySchema>;
export type CreateCategoryRuleInput = z.infer<typeof createCategoryRuleSchema>;

export { PAYMENT_TYPES };

/** One row as read from the statement. Amounts are integer yen; foreign details are info only. */
export type ParsedRow = {
  date: string;
  merchant: string;
  merchantRaw: string;
  /** お支払い金額: what the card charged and what counts toward the bill. Negative = refund. */
  amount: number;
  paymentType: PaymentType;
  installmentNo: number | null;
  installmentTotal: number | null;
  originalAmount: number | null;
  originalCurrency: string | null;
  fxRate: number | null;
  fxDate: string | null;
  sourceFlag: string | null;
  noteFlag: string | null;
};

export type ParsedStatement = {
  format: string;
  /** Card name as printed (NFKC-normalised). The card number and cardholder name are never kept. */
  cardName: string | null;
  paymentDate: string;
  /** お支払い合計額, for the total check. */
  total: number | null;
  rows: ParsedRow[];
};

export type PreviewRow = ParsedRow & {
  index: number;
  suggestedCategoryId: string | null;
  suggestedTags: string[];
  /** Same account + date + merchant + amount already exists. Unticked by default. */
  isDuplicate: boolean;
};

export type ImportPreview = {
  format: string;
  cardName: string | null;
  paymentDate: string;
  statementTotal: number | null;
  rowsTotal: number;
  /** rowsTotal - statementTotal. Non-zero means something was missed or mis-read. */
  difference: number | null;
  /** This exact text was already imported for this account. */
  alreadyImported: boolean;
  rows: PreviewRow[];
};

export type ImportResult = { batchId: string; billId: string; created: number };

export type CategoryRule = {
  id: string;
  matchText: string;
  matchType: "contains" | "regex";
  categoryId: string;
  priority: number;
};
