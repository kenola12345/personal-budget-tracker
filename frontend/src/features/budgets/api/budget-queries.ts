import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CreateBudgetInput, UpdateBudgetInput } from "@template/shared";

import { createBudget, deleteBudget, fetchBudgets, updateBudget } from "./budgets.api";

export const budgetKeys = { all: ["budgets"] as const };

export const useBudgets = () => useQuery({ queryKey: budgetKeys.all, queryFn: fetchBudgets });

function useBudgetMutation<V>(fn: (v: V) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: budgetKeys.all }),
  });
}

export const useCreateBudget = () =>
  useBudgetMutation((input: CreateBudgetInput) => createBudget(input));
export const useUpdateBudget = () =>
  useBudgetMutation((v: { id: string; input: UpdateBudgetInput }) => updateBudget(v.id, v.input));
export const useDeleteBudget = () => useBudgetMutation((id: string) => deleteBudget(id));
