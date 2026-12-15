import { Prisma } from "@prisma/client";
import type {
  Bill,
  BillBreakdownItem,
  BillStatus,
  CreateBillInput,
  CurrencyCode,
  PayBillInput,
  UpdateBillInput,
} from "@template/shared";

import { AppError } from "../errors/AppError.js";
import { prisma } from "../lib/prisma.js";
import { daysBetween, todayUtc } from "../lib/schedule.js";

const TOP_MERCHANTS = 5;

const dateOf = (d: Date): string => d.toISOString().slice(0, 10);

/** PAID is stored. OVERDUE is derived from the date, so it can't go stale. */
function statusOf(stored: string, daysUntil: number): BillStatus {
  if (stored === "PAID") return "PAID";
  return daysUntil < 0 ? "OVERDUE" : "UPCOMING";
}

export async function listBills(userId: string, status?: BillStatus): Promise<Bill[]> {
  const today = todayUtc();
  const rows = await prisma.bill.findMany({
    where: { userId },
    include: {
      account: { select: { name: true, kind: true, currency: true, linkedAccountId: true } },
    },
    orderBy: { paymentDate: "asc" },
  });
  const billIds = rows.map((b) => b.id);

  // Two grouped queries for every bill at once (no N+1).
  const [byCategory, byMerchant] = await Promise.all([
    prisma.transaction.groupBy({
      by: ["billId", "categoryId"],
      where: { userId, billId: { in: billIds } },
      _sum: { amount: true },
    }),
    prisma.transaction.groupBy({
      by: ["billId", "merchant"],
      where: { userId, billId: { in: billIds } },
      _sum: { amount: true },
    }),
  ]);

  const bills = rows.map((b): Bill => {
    const daysUntil = daysBetween(today, dateOf(b.paymentDate));
    const categories: BillBreakdownItem[] = byCategory
      .filter((g) => g.billId === b.id)
      .map((g) => ({ key: g.categoryId, amount: g._sum.amount ?? 0 }))
      .sort((x, y) => y.amount - x.amount);
    const merchants: BillBreakdownItem[] = byMerchant
      .filter((g) => g.billId === b.id)
      .map((g) => ({ key: g.merchant, amount: g._sum.amount ?? 0 }))
      .sort((x, y) => y.amount - x.amount)
      .slice(0, TOP_MERCHANTS);
    return {
      id: b.id,
      accountId: b.accountId,
      accountName: b.name || b.account.name,
      currency: b.account.currency as CurrencyCode,
      // A bill on a bank or cash account is paid from that account itself.
      linkedAccountId: b.account.kind === "CREDIT_CARD" ? b.account.linkedAccountId : b.accountId,
      paymentDate: dateOf(b.paymentDate),
      totalAmount: b.totalAmount,
      status: statusOf(b.status, daysUntil),
      daysUntil,
      paidAt: b.paidAt?.toISOString() ?? null,
      byCategory: categories,
      byMerchant: merchants,
    };
  });
  return status ? bills.filter((b) => b.status === status) : bills;
}

/**
 * Marks a bill paid: the bank account's balance drops by the bill total (a new snapshot), and the
 * card's owed amount shrinks by the same amount. All or nothing.
 */
export async function payBill(userId: string, id: string, input: PayBillInput): Promise<Bill> {
  const bill = await prisma.bill.findFirst({ where: { id, userId }, include: { account: true } });
  if (!bill) throw new AppError("NOT_FOUND", "Bill not found");
  if (bill.status === "PAID") throw new AppError("BILL_ALREADY_PAID", "This bill is already paid");

  const isCard = bill.account.kind === "CREDIT_CARD";
  const bankId = input.fromAccountId ?? (isCard ? bill.account.linkedAccountId : bill.accountId);
  if (!bankId) {
    throw new AppError("VALIDATION_ERROR", "Some fields are invalid", [
      { field: "fromAccountId", message: "Choose the account that pays this bill" },
    ]);
  }
  const bank = await prisma.account.findFirst({ where: { id: bankId, userId } });
  if (!bank) throw new AppError("NOT_FOUND", "Account not found");
  if (bank.kind === "CREDIT_CARD" || bank.currency !== bill.account.currency) {
    throw new AppError("VALIDATION_ERROR", "Some fields are invalid", [
      { field: "fromAccountId", message: "Choose a non-card account in the same currency" },
    ]);
  }

  await prisma.$transaction(async (tx) => {
    const latest = (accountId: string) =>
      tx.balanceSnapshot.findFirst({ where: { userId, accountId }, orderBy: { takenAt: "desc" } });

    await tx.bill.update({ where: { id }, data: { status: "PAID", paidAt: new Date() } });
    const bankBalance = (await latest(bank.id))?.amount ?? 0;
    await tx.balanceSnapshot.create({
      data: { userId, accountId: bank.id, amount: bankBalance - bill.totalAmount },
    });
    // Cards hold a negative (owed) balance; paying moves it toward zero, never past it.
    const cardBalance = isCard ? (await latest(bill.accountId))?.amount : undefined;
    if (cardBalance !== undefined && cardBalance < 0) {
      await tx.balanceSnapshot.create({
        data: {
          userId,
          accountId: bill.accountId,
          amount: Math.min(0, cardBalance + bill.totalAmount),
        },
      });
    }
  });

  const paid = (await listBills(userId)).find((b) => b.id === id);
  if (!paid) throw new AppError("NOT_FOUND", "Bill not found");
  return paid;
}

/** The user knows when the bank really takes the money; the statement date is only a default. */
export async function updateBill(
  userId: string,
  id: string,
  input: UpdateBillInput,
): Promise<Bill> {
  const bill = await prisma.bill.findFirst({ where: { id, userId } });
  if (!bill) throw new AppError("NOT_FOUND", "Bill not found");
  if (bill.status === "PAID") throw new AppError("BILL_ALREADY_PAID", "This bill is already paid");
  try {
    await prisma.bill.update({
      where: { id },
      data: {
        ...(input.paymentDate && { paymentDate: new Date(`${input.paymentDate}T00:00:00.000Z`) }),
        ...(input.totalAmount !== undefined && { totalAmount: input.totalAmount }),
      },
    });
  } catch (err) {
    // One bill per card per payment date (unique index).
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError(
        "BILL_DATE_TAKEN",
        "This account already has a bill with that name on that date",
      );
    }
    throw err;
  }
  const updated = (await listBills(userId)).find((b) => b.id === id);
  if (!updated) throw new AppError("NOT_FOUND", "Bill not found");
  return updated;
}

/** A bill typed in by hand (no statement behind it), for a credit card of the user. */
export async function createBill(userId: string, input: CreateBillInput): Promise<Bill> {
  const account = await prisma.account.findFirst({ where: { id: input.accountId, userId } });
  if (!account) throw new AppError("NOT_FOUND", "Account not found");
  if (account.archived) {
    throw new AppError("VALIDATION_ERROR", "Some fields are invalid", [
      { field: "accountId", message: "This account is archived" },
    ]);
  }
  // A bill on a bank or cash account needs a label, since the account name says nothing about it.
  const name = input.name?.trim() ?? "";
  if (account.kind !== "CREDIT_CARD" && name === "") {
    throw new AppError("VALIDATION_ERROR", "Some fields are invalid", [
      { field: "name", message: "Say what this bill is (for example Electricity)" },
    ]);
  }
  const paymentDate = new Date(`${input.paymentDate}T00:00:00.000Z`);
  let id: string;
  try {
    const row = await prisma.bill.create({
      data: {
        userId,
        accountId: account.id,
        paymentDate,
        name,
        totalAmount: input.totalAmount,
        // Old bills are history: paid on their date, with no effect on today's balances.
        ...(input.alreadyPaid && { status: "PAID" as const, paidAt: paymentDate }),
      },
    });
    id = row.id;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError(
        "BILL_DATE_TAKEN",
        "This account already has a bill with that name on that date",
      );
    }
    throw err;
  }
  const created = (await listBills(userId)).find((b) => b.id === id);
  if (!created) throw new AppError("NOT_FOUND", "Bill not found");
  return created;
}

/** Only a bill with no purchases behind it can be removed (an imported one is deleted by its statement). */
export async function deleteBill(userId: string, id: string): Promise<void> {
  const bill = await prisma.bill.findFirst({
    where: { id, userId },
    include: { _count: { select: { transactions: true } } },
  });
  if (!bill) throw new AppError("NOT_FOUND", "Bill not found");
  if (bill._count.transactions > 0) {
    throw new AppError("VALIDATION_ERROR", "Some fields are invalid", [
      { field: "id", message: "This bill has imported purchases and can't be deleted" },
    ]);
  }
  await prisma.bill.delete({ where: { id } });
}
