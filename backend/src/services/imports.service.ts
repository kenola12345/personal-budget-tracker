import type { ImportResult } from "@template/shared";

import { AppError } from "../errors/AppError.js";
import { guessCategory } from "../lib/categorize.js";
import { toDate } from "../lib/dates.js";
import { prisma } from "../lib/prisma.js";
import { parseStatement } from "../parsers/index.js";

/**
 * Saves the purchases of a pasted statement. Each row gets a key (source, date, shop, amount and
 * "the 2nd identical row"), so pasting the same statement again adds nothing, while two real
 * purchases of the same amount at the same shop on the same day are both kept.
 */
export async function importStatement(userId: string, text: string): Promise<ImportResult> {
  const statement = parseStatement(text);
  if (!statement || statement.rows.length === 0) {
    throw new AppError(
      "UNSUPPORTED_FORMAT",
      "Could not find any purchases. Paste the Yokohama VISA or PayPay card list as it is.",
    );
  }

  const seen = new Map<string, number>();
  const rows = statement.rows.map((row) => {
    const base = `${statement.source}|${row.date}|${row.merchant}|${String(row.amount)}`;
    const nth = (seen.get(base) ?? 0) + 1;
    seen.set(base, nth);
    return { ...row, importKey: `${base}|${String(nth)}` };
  });

  const existing = await prisma.expense.findMany({
    where: { userId, importKey: { in: rows.map((r) => r.importKey) } },
    select: { importKey: true },
  });
  const known = new Set(existing.map((e) => e.importKey));
  const fresh = rows.filter((r) => !known.has(r.importKey));

  await prisma.expense.createMany({
    skipDuplicates: true,
    data: fresh.map((r) => ({
      userId,
      date: toDate(r.date),
      merchant: r.merchant,
      amount: r.amount,
      source: statement.source,
      category: guessCategory(r.merchant),
      importKey: r.importKey,
    })),
  });

  const dates = rows.map((r) => r.date).sort();
  return {
    source: statement.source,
    firstDate: dates[0] ?? "",
    lastDate: dates[dates.length - 1] ?? "",
    found: rows.length,
    added: fresh.length,
    skipped: rows.length - fresh.length,
    addedAmount: fresh.reduce((sum, r) => sum + r.amount, 0),
  };
}
