import {
  type Breakpoint,
  type Layout,
  type LayoutPage,
  type SaveLayoutInput,
  widgetItemSchema,
} from "@template/shared";
import { z } from "zod";

import { prisma } from "../lib/prisma.js";

const key = (userId: string, page: LayoutPage, breakpoint: Breakpoint) => ({
  userId_page_breakpoint: { userId, page, breakpoint },
});

export async function getLayout(
  userId: string,
  page: LayoutPage,
  breakpoint: Breakpoint,
): Promise<Layout> {
  const row = await prisma.widgetLayout.findUnique({ where: key(userId, page, breakpoint) });
  if (!row) return { items: null };
  // The column is free-form JSON. If it ever holds something invalid (older version, manual edit)
  // fall back to the default layout instead of breaking the dashboard.
  const parsed = z.array(widgetItemSchema).safeParse(row.items);
  return { items: parsed.success ? parsed.data : null };
}

export async function saveLayout(
  userId: string,
  page: LayoutPage,
  breakpoint: Breakpoint,
  input: SaveLayoutInput,
): Promise<Layout> {
  await prisma.widgetLayout.upsert({
    where: key(userId, page, breakpoint),
    create: { userId, page, breakpoint, items: input.items },
    update: { items: input.items },
  });
  return { items: input.items };
}

/** "Reset to default": forget the saved layout. */
export async function resetLayout(
  userId: string,
  page: LayoutPage,
  breakpoint: Breakpoint,
): Promise<void> {
  await prisma.widgetLayout.deleteMany({ where: { userId, page, breakpoint } });
}
