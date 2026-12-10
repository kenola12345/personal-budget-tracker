import type { CategoryRule as RuleRow } from "@prisma/client";
import type { CategoryRule, CreateCategoryRuleInput } from "@template/shared";

import { AppError } from "../errors/AppError.js";
import { prisma } from "../lib/prisma.js";

function toRule(row: RuleRow): CategoryRule {
  return {
    id: row.id,
    matchText: row.matchText,
    matchType: row.matchType === "regex" ? "regex" : "contains",
    categoryId: row.categoryId,
    priority: row.priority,
  };
}

export async function listRules(userId: string): Promise<CategoryRule[]> {
  const rows = await prisma.categoryRule.findMany({
    where: { userId },
    orderBy: { priority: "asc" },
  });
  return rows.map(toRule);
}

export async function createRule(
  userId: string,
  input: CreateCategoryRuleInput,
): Promise<CategoryRule> {
  const category = await prisma.category.findFirst({ where: { id: input.categoryId, userId } });
  if (!category) throw new AppError("NOT_FOUND", "Category not found");
  if (input.matchType === "regex") {
    try {
      new RegExp(input.matchText);
    } catch {
      throw new AppError("VALIDATION_ERROR", "Some fields are invalid", [
        { field: "matchText", message: "Not a valid regular expression" },
      ]);
    }
  }
  const last = await prisma.categoryRule.aggregate({ where: { userId }, _max: { priority: true } });
  const row = await prisma.categoryRule.create({
    data: { userId, ...input, priority: (last._max.priority ?? -1) + 1 },
  });
  return toRule(row);
}

export async function deleteRule(userId: string, id: string): Promise<void> {
  const found = await prisma.categoryRule.findFirst({ where: { id, userId } });
  if (!found) throw new AppError("NOT_FOUND", "Rule not found");
  await prisma.categoryRule.delete({ where: { id } });
}
