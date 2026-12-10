import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CreateRecurringInput, UpdateRecurringInput } from "@template/shared";

import { createRecurring, deleteRecurring, fetchRecurring, updateRecurring } from "./recurring.api";

export const recurringKeys = { all: ["recurring"] as const };

export const useRecurring = () =>
  useQuery({ queryKey: recurringKeys.all, queryFn: fetchRecurring });

function useInvalidating<V>(fn: (v: V) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: recurringKeys.all }),
  });
}

export const useCreateRecurring = () =>
  useInvalidating((input: CreateRecurringInput) => createRecurring(input));

export const useUpdateRecurring = () =>
  useInvalidating((v: { id: string; input: UpdateRecurringInput }) =>
    updateRecurring(v.id, v.input),
  );

export const useDeleteRecurring = () => useInvalidating((id: string) => deleteRecurring(id));
