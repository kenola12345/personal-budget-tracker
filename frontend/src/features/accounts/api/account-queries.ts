import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  BalancesSummary,
  CreateAccountInput,
  GroupInput,
  UpdateAccountInput,
} from "@template/shared";

import {
  createAccount,
  createGroup,
  deleteAccount,
  deleteGroup,
  fetchBalanceHistory,
  fetchCurrencies,
  fetchSummary,
  recordBalance,
  saveOrder,
  updateAccount,
} from "./accounts.api";

export const accountKeys = {
  all: ["accounts"] as const,
  summary: () => [...accountKeys.all, "summary"] as const,
  currencies: () => [...accountKeys.all, "currencies"] as const,
  history: (id: string) => [...accountKeys.all, "history", id] as const,
};

export const useSummary = () =>
  useQuery({ queryKey: accountKeys.summary(), queryFn: fetchSummary });

export const useCurrencies = () =>
  useQuery({ queryKey: accountKeys.currencies(), queryFn: fetchCurrencies, staleTime: Infinity });

/** Every mutation refetches the summary: totals depend on all accounts. */
function useSummaryMutation<V>(fn: (v: V) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: accountKeys.summary() }),
  });
}

export const useCreateAccount = () =>
  useSummaryMutation((input: CreateAccountInput) => createAccount(input));

export const useUpdateAccount = () =>
  useSummaryMutation((v: { id: string; input: UpdateAccountInput }) =>
    updateAccount(v.id, v.input),
  );

export const useDeleteAccount = () => useSummaryMutation((id: string) => deleteAccount(id));

export const useRecordBalance = () =>
  useSummaryMutation((v: { id: string; amount: number }) => recordBalance(v.id, v.amount));

export const useCreateGroup = () => useSummaryMutation((input: GroupInput) => createGroup(input));

export const useDeleteGroup = () => useSummaryMutation((id: string) => deleteGroup(id));

/** Drag-and-drop order: show the new order at once, then save; refetch fixes it if the save fails. */
export function useSaveOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveOrder,
    onMutate: (ids: string[]) => {
      queryClient.setQueryData<BalancesSummary>(accountKeys.summary(), (old) => {
        if (!old) return old;
        const position = new Map(ids.map((id, index) => [id, index]));
        const accounts = old.accounts
          .map((a) => ({ ...a, sortOrder: position.get(a.id) ?? a.sortOrder }))
          .sort((x, y) => x.sortOrder - y.sortOrder);
        return { ...old, accounts };
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: accountKeys.summary() }),
  });
}

export const useBalanceHistory = (id: string, enabled: boolean) =>
  useQuery({ queryKey: accountKeys.history(id), queryFn: () => fetchBalanceHistory(id), enabled });
