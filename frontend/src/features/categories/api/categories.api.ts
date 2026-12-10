import type { Category, CreateCategoryInput, UpdateCategoryInput } from "@template/shared";

import { apiFetch, jsonBody } from "@/lib/api-client";

export const fetchCategories = (): Promise<Category[]> => apiFetch<Category[]>("/categories");

export const createCategory = (input: CreateCategoryInput): Promise<Category> =>
  apiFetch<Category>("/categories", { method: "POST", ...jsonBody(input) });

export const updateCategory = (id: string, input: UpdateCategoryInput): Promise<Category> =>
  apiFetch<Category>(`/categories/${id}`, { method: "PATCH", ...jsonBody(input) });

export const deleteCategory = (id: string): Promise<void> =>
  apiFetch<undefined>(`/categories/${id}`, { method: "DELETE" });
