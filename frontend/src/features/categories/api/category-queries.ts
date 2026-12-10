import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CreateCategoryInput } from "@template/shared";

import { createCategory, deleteCategory, fetchCategories } from "./categories.api";

export const categoryKeys = { all: ["categories"] as const };

export const useCategories = () =>
  useQuery({ queryKey: categoryKeys.all, queryFn: fetchCategories, staleTime: 60_000 });

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCategoryInput) => createCategory(input),
    onSettled: () => queryClient.invalidateQueries({ queryKey: categoryKeys.all }),
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteCategory(id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: categoryKeys.all }),
  });
}
