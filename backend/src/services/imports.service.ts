import { createHash } from "node:crypto";

import { Prisma } from "@prisma/client";
import type {
  ImportPreview,
  ImportPreviewBody,
  ImportResult,
  ImportSaveBody,
  ParsedStatement,
  PreviewRow,
} from "@template/shared";

import { AppError } from "../errors/AppError.js";
import { prisma } from "../lib/prisma.js";
import { parseStatement } from "../parsers/index.js";
import { listCategories } from "./categories.service.js";
import { builtInCategoryName, userRuleCategoryId } from "./categorize.js";

const toDate = (value: string): Date => new Date(`${value}T00:00:00.000Z`);

/** SHA-256 only: the raw text holds card and cardholder details and is never stored. */
const hashText = (text: string): string => createHash("sha256").update(text).digest("hex");

async function loadAccount(userId: string, accountId: string) {
  const account = await prisma.account.findFirst({ where: { id: accountId, userId } });
  if (!account) throw new AppError("NOT_FOUND", "Account not found");
  // The statement amounts are yen; importing them into a dollar account would be silently wrong.
  if (account.currency !== "JPY") {
    throw new AppError("VALIDATION_ERROR", "Some fields are invalid", [
      { field: "accountId", message: "This statement is in yen: choose a JPY account" },
    ]);
  }
  return account;
}

function parseOrThrow(text: string): ParsedStatement {
  const statement = parseStatement(text);
  if (!statement || statement.rows.length === 0) {
    throw new AppError("UNSUPPORTED_FORMAT", "This statement format isn't supported yet");
  }
  return statement;
}

export async function previewImport(
  userId: string,
  input: ImportPreviewBody,
): Promise<ImportPreview> {
  await loadAccount(userId, input.accountId);
  const statement = parseOrThrow(input.text);

  const [categories, rules, batch] = await Promise.all([
    listCategories(userId),
    prisma.categoryRule.findMany({ where: { userId }, orderBy: { priority: "asc" } }),
    prisma.importBatch.findUnique({
      where: { accountId_textHash: { accountId: input.accountId, textHash: hashText(input.text) } },
    }),
  ]);

  const dates = statement.rows.map((r) => r.date).sort();
  const existing = await prisma.transaction.findMany({
    where: {
      userId,
      accountId: input.accountId,
      date: { gte: toDate(dates[0] ?? ""), lte: toDate(dates[dates.length - 1] ?? "") },
    },
    select: { date: true, merchant: true, amount: true, direction: true },
  });
  const seen = new Set(
    existing.map(
      (t) =>
        `${t.date.toISOString().slice(0, 10)}|${t.merchant}|${String(t.direction === "IN" ? -t.amount : t.amount)}`,
    ),
  );

  const expenseByName = new Map(
    categories.filter((c) => c.direction === "OUT").map((c) => [c.name, c.id]),
  );

  const rows: PreviewRow[] = statement.rows.map((row, index) => {
    const builtIn = builtInCategoryName(row.merchant);
    // Refunds (negative) aren't suggested an expense category.
    const suggestedCategoryId =
      row.amount < 0
        ? null
        : (userRuleCategoryId(row.merchant, rules) ??
          (builtIn ? (expenseByName.get(builtIn) ?? null) : null));
    return {
      ...row,
      index,
      suggestedCategoryId,
      // Any foreign-currency row probably belongs to a trip.
      suggestedTags: row.originalCurrency ? ["travel"] : [],
      isDuplicate: seen.has(`${row.date}|${row.merchant}|${String(row.amount)}`),
    };
  });

  const rowsTotal = rows.reduce((sum, r) => sum + r.amount, 0);
  return {
    format: statement.format,
    cardName: statement.cardName,
    paymentDate: statement.paymentDate,
    statementTotal: statement.total,
    rowsTotal,
    difference: statement.total === null ? null : rowsTotal - statement.total,
    alreadyImported: batch !== null,
    rows,
  };
}

export async function saveImport(userId: string, input: ImportSaveBody): Promise<ImportResult> {
  await loadAccount(userId, input.accountId);
  // Parse again on the server: amounts come from the pasted text, never from the client's rows.
  const statement = parseOrThrow(input.text);
  // The user may set the real debit date; otherwise use the one printed on the statement.
  const paymentDate = input.paymentDate ?? statement.paymentDate;
  if (!paymentDate) {
    throw new AppError("UNSUPPORTED_FORMAT", "Couldn't find the payment date in this statement");
  }

  const edits = new Map(input.rows.map((e) => [e.index, e]));
  const chosen = statement.rows.flatMap((row, index) => {
    const edit = edits.get(index);
    return edit?.include ? [{ row, edit }] : [];
  });
  if (chosen.length === 0) {
    throw new AppError("VALIDATION_ERROR", "Some fields are invalid", [
      { field: "rows", message: "Select at least one row to import" },
    ]);
  }

  const categoryIds = [
    ...new Set(chosen.flatMap(({ edit }) => (edit.categoryId ? [edit.categoryId] : []))),
  ];
  if (categoryIds.length > 0) {
    const found = await prisma.category.findMany({ where: { userId, id: { in: categoryIds } } });
    if (found.length !== categoryIds.length) throw new AppError("NOT_FOUND", "Category not found");
  }
  const categoryDirection = new Map(
    (await prisma.category.findMany({ where: { userId, id: { in: categoryIds } } })).map((c) => [
      c.id,
      c.direction,
    ]),
  );

  const rowsTotal = statement.rows.reduce((sum, r) => sum + r.amount, 0);
  try {
    return await prisma.$transaction(async (tx) => {
      const batch = await tx.importBatch.create({
        data: {
          userId,
          accountId: input.accountId,
          format: statement.format,
          textHash: hashText(input.text),
          rowCount: chosen.length,
          total: statement.total ?? rowsTotal,
        },
      });
      const bill = await tx.bill.upsert({
        where: {
          accountId_paymentDate_name: {
            accountId: input.accountId,
            paymentDate: toDate(paymentDate),
            // Imported statements have no label; only bills added by hand do.
            name: "",
          },
        },
        create: {
          userId,
          accountId: input.accountId,
          paymentDate: toDate(paymentDate),
          totalAmount: statement.total ?? rowsTotal,
          // Past statements are history: paid on their date, with no effect on current balances.
          ...(input.alreadyPaid && { status: "PAID" as const, paidAt: toDate(paymentDate) }),
        },
        update: {
          totalAmount: statement.total ?? rowsTotal,
          ...(input.alreadyPaid && { status: "PAID" as const, paidAt: toDate(paymentDate) }),
        },
      });
      for (const { row, edit } of chosen) {
        const direction = row.amount < 0 ? "IN" : "OUT";
        if (edit.categoryId && categoryDirection.get(edit.categoryId) !== direction) {
          throw new AppError("VALIDATION_ERROR", "Some fields are invalid", [
            { field: "categoryId", message: "Category doesn't match income / expense" },
          ]);
        }
        await tx.transaction.create({
          data: {
            userId,
            accountId: input.accountId,
            date: toDate(row.date),
            merchant: edit.merchant ?? row.merchant,
            merchantRaw: row.merchantRaw,
            amount: Math.abs(row.amount),
            direction,
            categoryId: edit.categoryId ?? null,
            paymentType: row.paymentType,
            installmentNo: row.installmentNo,
            installmentTotal: row.installmentTotal,
            originalAmount: row.originalAmount === null ? null : Math.abs(row.originalAmount),
            originalCurrency: row.originalCurrency,
            fxRate: row.fxRate,
            fxDate: row.fxDate ? toDate(row.fxDate) : null,
            tags: edit.tags ?? (row.originalCurrency ? ["travel"] : []),
            sourceFlag: row.sourceFlag,
            noteFlag: row.noteFlag,
            billId: bill.id,
            importBatchId: batch.id,
          },
        });
      }
      return { batchId: batch.id, billId: bill.id, created: chosen.length };
    });
  } catch (err) {
    // The unique (accountId, textHash) also closes the race of two simultaneous saves.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError("DUPLICATE_IMPORT", "This statement was already imported");
    }
    throw err;
  }
}
