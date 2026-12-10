import type { AccountGroup as GroupRow } from "@prisma/client";
import type { AccountGroup, GroupInput } from "@template/shared";

import { AppError } from "../errors/AppError.js";
import { prisma } from "../lib/prisma.js";

export function toGroup(row: GroupRow): AccountGroup {
  return { id: row.id, name: row.name, sortOrder: row.sortOrder };
}

export async function listGroups(userId: string): Promise<AccountGroup[]> {
  const rows = await prisma.accountGroup.findMany({
    where: { userId },
    orderBy: { sortOrder: "asc" },
  });
  return rows.map(toGroup);
}

export async function createGroup(userId: string, input: GroupInput): Promise<AccountGroup> {
  const last = await prisma.accountGroup.aggregate({
    where: { userId },
    _max: { sortOrder: true },
  });
  const row = await prisma.accountGroup.create({
    data: { userId, name: input.name, sortOrder: (last._max.sortOrder ?? -1) + 1 },
  });
  return toGroup(row);
}

export async function renameGroup(
  userId: string,
  id: string,
  input: GroupInput,
): Promise<AccountGroup> {
  const found = await prisma.accountGroup.findFirst({ where: { id, userId } });
  if (!found) throw new AppError("NOT_FOUND", "Group not found");
  return toGroup(await prisma.accountGroup.update({ where: { id }, data: { name: input.name } }));
}

export async function deleteGroup(userId: string, id: string): Promise<void> {
  const found = await prisma.accountGroup.findFirst({ where: { id, userId } });
  if (!found) throw new AppError("NOT_FOUND", "Group not found");
  await prisma.accountGroup.delete({ where: { id } });
}
