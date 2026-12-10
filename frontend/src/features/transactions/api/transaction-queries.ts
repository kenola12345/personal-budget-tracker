import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CreateTransactionInput } from "@template/shared";

import {
  createTransaction,
  deleteTransaction,
  fetchTransactions,
  type TransactionFilters,
  updateTransaction,
} from "./transactions.api";

export const transactionKeys = {
  all: ["transactions"] as const,
  list: (filters: TransactionFilters) => [...transactionKeys.all, "list", filters] as const,
};

export const useTransactions = (filters: TransactionFilters) =>
  useQuery({
    queryKey: transactionKeys.list(filters),
    queryFn: () => fetchTransactions(filters),
    placeholderData: keepPreviousData,
  });

function useInvalidating<V>(fn: (v: V) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: transactionKeys.all }),
  });
}

export const useCreateTransaction = () =>
  useInvalidating((input: CreateTransactionInput) => createTransaction(input));

export const useUpdateTransaction = () =>
  useInvalidating((v: { id: string; input: CreateTransactionInput }) =>
    updateTransaction(v.id, v.input),
  );

export const useDeleteTransaction = () => useInvalidating((id: string) => deleteTransaction(id));
