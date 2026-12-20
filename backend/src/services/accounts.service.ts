import type { Account as Row } from "@prisma/client";
import type { Account, CreateAccountInput, UpdateAccountInput } from "@template/shared";

import { AppError } from "../errors/AppError.js";
import { prisma } from "../lib/prisma.js";

export function toAccount(row: Row): Account {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    balance: row.balance,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listAccounts(userId: string): Promise<Account[]> {
  const rows = await prisma.account.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
  return rows.map(toAccount);
}

export async function createAccount(userId: string, input: CreateAccountInput): Promise<Account> {
  return toAccount(await prisma.account.create({ data: { userId, ...input } }));
}

// Other users' accounts answer 404, never 403, so ids can't be probed.
async function owned(userId: string, id: string): Promise<void> {
  const found = await prisma.account.findFirst({ where: { id, userId }, select: { id: true } });
  if (!found) throw new AppError("NOT_FOUND", "Account not found");
}

/** The balance is whatever the user types: nothing in the app changes it by itself. */
export async function updateAccount(
  userId: string,
  id: string,
  input: UpdateAccountInput,
): Promise<Account> {
  await owned(userId, id);
  return toAccount(await prisma.account.update({ where: { id }, data: input }));
}

export async function deleteAccount(userId: string, id: string): Promise<void> {
  await owned(userId, id);
  await prisma.account.delete({ where: { id } });
}
