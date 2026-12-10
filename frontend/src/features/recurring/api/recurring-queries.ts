import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ChangeRecurringInput,
  CreateRecurringInput,
  UpdateRecurringInput,
} from "@template/shared";

import {
  changeRecurring,
  clearOverride,
  createRecurring,
  deleteRecurring,
  fetchRecurring,
  setOverride,
  updateRecurring,
} from "./recurring.api";

export const recurringKeys = { all: ["recurring"] as const };

export const useRecurring = () =>
  useQuery({ queryKey: recurringKeys.all, queryFn: fetchRecurring });

function useInvalidating<V>(fn: (v: V) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    // The history shows scheduled income and fixed costs, so it changes too.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: recurringKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
      ]),
  });
}

export const useCreateRecurring = () =>
  useInvalidating((input: CreateRecurringInput) => createRecurring(input));

export const useUpdateRecurring = () =>
  useInvalidating((v: { id: string; input: UpdateRecurringInput }) =>
    updateRecurring(v.id, v.input),
  );

export const useDeleteRecurring = () => useInvalidating((id: string) => deleteRecurring(id));

export const useChangeRecurring = () =>
  useInvalidating((v: { id: string; input: ChangeRecurringInput }) =>
    changeRecurring(v.id, v.input),
  );

export const useSetOverride = () =>
  useInvalidating((v: { id: string; month: string; amount: number }) =>
    setOverride(v.id, v.month, v.amount),
  );

export const useClearOverride = () =>
  useInvalidating((v: { id: string; month: string }) => clearOverride(v.id, v.month));
