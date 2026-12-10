import type { Category as CategoryRow } from "@prisma/client";
import type { Category, CreateCategoryInput, UpdateCategoryInput } from "@template/shared";

import { AppError } from "../errors/AppError.js";
import { prisma } from "../lib/prisma.js";

const DEFAULT_COLOR = "#64748B";
const DEFAULT_ICON = "🏷️";

type Seed = { name: string; icon: string; color: string; children?: string[] };

const DEFAULT_EXPENSE: Seed[] = [
  {
    name: "Food",
    icon: "🍽️",
    color: "#F97316",
    children: ["Groceries", "Convenience store", "Eating out", "Café"],
  },
  {
    name: "Transport",
    icon: "🚃",
    color: "#3B82F6",
    children: ["Train top-up", "Rideshare", "Car"],
  },
  { name: "Utilities", icon: "💡", color: "#3B82F6" },
  { name: "Subscriptions", icon: "📺", color: "#3B82F6", children: ["Streaming", "Memberships"] },
  { name: "Shopping", icon: "🛍️", color: "#EC4899", children: ["Books"] },
  { name: "Rent", icon: "🏠", color: "#3B82F6" },
  { name: "Other", icon: "📦", color: "#64748B" },
];
const DEFAULT_INCOME: Seed[] = [
  { name: "Salary", icon: "💼", color: "#16A34A" },
  { name: "Other income", icon: "💰", color: "#16A34A" },
];

export function toCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    parentId: row.parentId,
    name: row.name,
    color: row.color,
    icon: row.icon,
    direction: row.direction,
    sortOrder: row.sortOrder,
  };
}

/** Everyone starts with the categories used by the built-in auto-categorisation rules (Phase 3). */
async function seedDefaults(userId: string): Promise<void> {
  let order = 0;
  for (const [direction, seeds] of [
    ["OUT", DEFAULT_EXPENSE],
    ["IN", DEFAULT_INCOME],
  ] as const) {
    for (const seed of seeds) {
      const parent = await prisma.category.create({
        data: {
          userId,
          name: seed.name,
          icon: seed.icon,
          color: seed.color,
          direction,
          sortOrder: order++,
        },
      });
      for (const child of seed.children ?? []) {
        await prisma.category.create({
          data: {
            userId,
            parentId: parent.id,
            name: child,
            icon: seed.icon,
            color: seed.color,
            direction,
            sortOrder: order++,
          },
        });
      }
    }
  }
}

export async function listCategories(userId: string): Promise<Category[]> {
  // Lazy seeding covers accounts that existed before categories did, without a data migration.
  if ((await prisma.category.count({ where: { userId } })) === 0) await seedDefaults(userId);
  const rows = await prisma.category.findMany({ where: { userId }, orderBy: { sortOrder: "asc" } });
  return rows.map(toCategory);
}

async function findOwned(userId: string, id: string): Promise<CategoryRow> {
  const row = await prisma.category.findFirst({ where: { id, userId } });
  if (!row) throw new AppError("NOT_FOUND", "Category not found");
  return row;
}

export async function createCategory(
  userId: string,
  input: CreateCategoryInput,
): Promise<Category> {
  let direction = input.direction;
  if (input.parentId) {
    const parent = await findOwned(userId, input.parentId);
    // Only two levels (category -> subcategory), and a subcategory shares its parent's direction.
    if (parent.parentId) {
      throw new AppError("VALIDATION_ERROR", "Subcategories can't have subcategories", [
        { field: "parentId", message: "Choose a top-level category" },
      ]);
    }
    direction = parent.direction;
  }
  const last = await prisma.category.aggregate({ where: { userId }, _max: { sortOrder: true } });
  const row = await prisma.category.create({
    data: {
      userId,
      parentId: input.parentId ?? null,
      name: input.name,
      direction,
      color: input.color ?? DEFAULT_COLOR,
      icon: input.icon ?? DEFAULT_ICON,
      sortOrder: (last._max.sortOrder ?? -1) + 1,
    },
  });
  return toCategory(row);
}

export async function updateCategory(
  userId: string,
  id: string,
  input: UpdateCategoryInput,
): Promise<Category> {
  await findOwned(userId, id);
  return toCategory(await prisma.category.update({ where: { id }, data: input }));
}

export async function deleteCategory(userId: string, id: string): Promise<void> {
  await findOwned(userId, id);
  const [children, splits] = await Promise.all([
    prisma.category.count({ where: { userId, parentId: id } }),
    prisma.transactionSplit.count({ where: { categoryId: id } }),
  ]);
  if (children > 0) throw new AppError("CATEGORY_IN_USE", "Delete its subcategories first");
  if (splits > 0)
    throw new AppError("CATEGORY_IN_USE", "This category is used in split transactions");
  // Plain transactions just become uncategorised (ON DELETE SET NULL).
  await prisma.category.delete({ where: { id } });
}
