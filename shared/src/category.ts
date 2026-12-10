import { z } from "zod";

export const DIRECTIONS = ["IN", "OUT"] as const;
export type Direction = (typeof DIRECTIONS)[number];

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a color like #3B82F6");
const name = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(40, "Name must be 40 characters or less");

export const createCategorySchema = z.object({
  name,
  /** Set for a subcategory. It inherits the parent's direction. */
  parentId: z.string().min(1).nullish(),
  direction: z.enum(DIRECTIONS),
  color: hexColor.optional(),
  icon: z.string().trim().min(1).max(8).optional(),
});

export const updateCategorySchema = z
  .object({
    name: name.optional(),
    color: hexColor.optional(),
    icon: z.string().trim().min(1).max(8).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Send at least one field to update");

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

export type Category = {
  id: string;
  parentId: string | null;
  name: string;
  color: string;
  icon: string;
  direction: Direction;
  sortOrder: number;
};
