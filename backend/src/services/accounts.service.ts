import type { Account as AccountRow } from "@prisma/client";
import type {
  Account,
  CreateAccountInput,
  CurrencyCode,
  RecordBalanceInput,
  ReorderAccountsInput,
  UpdateAccountInput,
} from "@template/shared";
import type { BalanceSnapshot } from "@template/shared";

import { AppError } from "../errors/AppError.js";
import { prisma } from "../lib/prisma.js";

// Every query here is scoped by userId. Another user's record answers NOT_FOUND, never FORBIDDEN,
// so IDs can't be probed.

const DEFAULT_COLOR = "#8B5CF6";
const DEFAULT_ICON = "💴";

type Latest = { amount: number; takenAt: Date };

export function toAccount(row: AccountRow, latest?: Latest): Account {
  return {
    id: row.id,
    groupId: row.groupId,
    kind: row.kind,
    customKindLabel: row.customKindLabel,
    name: row.name,
    institution: row.institution,
    currency: row.currency as CurrencyCode,
    color: row.color,
    icon: row.icon,
    sortOrder: row.sortOrder,
    includeInTotal: row.includeInTotal,
    includeInForecast: row.includeInForecast,
    archived: row.archived,
    linkedAccountId: row.linkedAccountId,
    closingDay: row.closingDay,
    paymentDay: row.paymentDay,
    balance: latest?.amount ?? null,
    balanceAt: latest?.takenAt.toISOString() ?? null,
  };
}

/** Latest snapshot per account for one user, in a single query (no N+1). */
export async function latestBalances(userId: string): Promise<Map<string, Latest>> {
  const rows = await prisma.balanceSnapshot.findMany({
    where: { userId },
    orderBy: { takenAt: "desc" },
    distinct: ["accountId"],
    select: { accountId: true, amount: true, takenAt: true },
  });
  return new Map(rows.map((r) => [r.accountId, { amount: r.amount, takenAt: r.takenAt }]));
}

async function findOwned(userId: string, id: string): Promise<AccountRow> {
  const row = await prisma.account.findFirst({ where: { id, userId } });
  if (!row) throw new AppError("NOT_FOUND", "Account not found");
  return row;
}

async function assertGroupOwned(userId: string, groupId: string | null | undefined): Promise<void> {
  if (!groupId) return;
  const group = await prisma.accountGroup.findFirst({ where: { id: groupId, userId } });
  if (!group) throw new AppError("NOT_FOUND", "Group not found");
}

/** The paying bank must be the user's own, not a card, and in the same currency as the card. */
async function assertLinkedBank(
  userId: string,
  linkedAccountId: string | null | undefined,
  currency: string,
): Promise<void> {
  if (!linkedAccountId) return;
  const bank = await prisma.account.findFirst({ where: { id: linkedAccountId, userId } });
  if (!bank) throw new AppError("NOT_FOUND", "Account not found");
  if (bank.kind === "CREDIT_CARD" || bank.currency !== currency) {
    throw new AppError("VALIDATION_ERROR", "Some fields are invalid", [
      { field: "linkedAccountId", message: "Choose a non-card account in the same currency" },
    ]);
  }
}

export async function listAccounts(userId: string): Promise<Account[]> {
  const [rows, latest] = await Promise.all([
    prisma.account.findMany({ where: { userId }, orderBy: { sortOrder: "asc" } }),
    latestBalances(userId),
  ]);
  return rows.map((row) => toAccount(row, latest.get(row.id)));
}

export async function createAccount(userId: string, input: CreateAccountInput): Promise<Account> {
  await assertGroupOwned(userId, input.groupId);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  await assertLinkedBank(userId, input.linkedAccountId, input.currency ?? user.mainCurrency);
  const last = await prisma.account.aggregate({ where: { userId }, _max: { sortOrder: true } });

  const row = await prisma.$transaction(async (tx) => {
    const created = await tx.account.create({
      data: {
        userId,
        kind: input.kind,
        customKindLabel: input.customKindLabel ?? null,
        name: input.name,
        institution: input.institution ?? null,
        // Default to the main currency, but the account may be in any other currency.
        currency: input.currency ?? user.mainCurrency,
        groupId: input.groupId ?? null,
        linkedAccountId: input.linkedAccountId ?? null,
        closingDay: input.closingDay ?? null,
        paymentDay: input.paymentDay ?? null,
        color: input.color ?? DEFAULT_COLOR,
        icon: input.icon ?? DEFAULT_ICON,
        includeInTotal: input.includeInTotal ?? true,
        includeInForecast: input.includeInForecast ?? true,
        sortOrder: (last._max.sortOrder ?? -1) + 1,
      },
    });
    if (input.initialBalance !== undefined) {
      await tx.balanceSnapshot.create({
        data: { userId, accountId: created.id, amount: input.initialBalance },
      });
    }
    return created;
  });
  const latest = await latestBalances(userId);
  return toAccount(row, latest.get(row.id));
}

export async function updateAccount(
  userId: string,
  id: string,
  input: UpdateAccountInput,
): Promise<Account> {
  const existing = await findOwned(userId, id);
  await assertGroupOwned(userId, input.groupId);
  if (input.linkedAccountId === id) {
    throw new AppError("VALIDATION_ERROR", "Some fields are invalid", [
      { field: "linkedAccountId", message: "An account can't pay itself" },
    ]);
  }
  await assertLinkedBank(userId, input.linkedAccountId, existing.currency);
  const row = await prisma.account.update({ where: { id }, data: input });
  const latest = await latestBalances(userId);
  return toAccount(row, latest.get(id));
}

export async function deleteAccount(userId: string, id: string): Promise<void> {
  await findOwned(userId, id);
  // Snapshots go with the account (ON DELETE CASCADE). Prefer archiving to keep history.
  await prisma.account.delete({ where: { id } });
}

/** Saves the drag-and-drop order: position in `ids` becomes sortOrder. */
export async function reorderAccounts(userId: string, input: ReorderAccountsInput): Promise<void> {
  const owned = await prisma.account.count({ where: { userId, id: { in: input.ids } } });
  if (owned !== new Set(input.ids).size) throw new AppError("NOT_FOUND", "Account not found");
  await prisma.$transaction(
    input.ids.map((id, index) =>
      prisma.account.update({ where: { id }, data: { sortOrder: index } }),
    ),
  );
}

/** A balance update is a new dated snapshot, never an edit, so the history is kept. */
export async function recordBalance(
  userId: string,
  id: string,
  input: RecordBalanceInput,
): Promise<BalanceSnapshot> {
  await findOwned(userId, id);
  const row = await prisma.balanceSnapshot.create({
    data: { userId, accountId: id, amount: input.amount },
  });
  return {
    id: row.id,
    accountId: row.accountId,
    amount: row.amount,
    takenAt: row.takenAt.toISOString(),
  };
}

export async function balanceHistory(userId: string, id: string): Promise<BalanceSnapshot[]> {
  await findOwned(userId, id);
  const rows = await prisma.balanceSnapshot.findMany({
    where: { userId, accountId: id },
    orderBy: { takenAt: "desc" },
    take: 100,
  });
  return rows.map((row) => ({
    id: row.id,
    accountId: row.accountId,
    amount: row.amount,
    takenAt: row.takenAt.toISOString(),
  }));
}
