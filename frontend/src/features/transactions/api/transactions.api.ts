import type {
  CreateTransactionInput,
  ListTransactionsQuery,
  Transaction,
  UpdateTransactionInput,
} from "@template/shared";

import { apiFetch, jsonBody } from "@/lib/api-client";

export type TransactionFilters = Partial<
  Pick<ListTransactionsQuery, "accountId" | "categoryId" | "tag" | "limit">
>;

export function fetchTransactions(filters: TransactionFilters): Promise<Transaction[]> {
  const params = new URLSearchParams();
  const entries = Object.entries(filters) as [string, string | number | undefined][];
  for (const [key, value] of entries) {
    if (value !== undefined && String(value) !== "") params.set(key, String(value));
  }
  return apiFetch<Transaction[]>(`/transactions?${params.toString()}`);
}

export const createTransaction = (input: CreateTransactionInput): Promise<Transaction> =>
  apiFetch<Transaction>("/transactions", { method: "POST", ...jsonBody(input) });

export const updateTransaction = (
  id: string,
  input: UpdateTransactionInput,
): Promise<Transaction> =>
  apiFetch<Transaction>(`/transactions/${id}`, { method: "PATCH", ...jsonBody(input) });

export const deleteTransaction = (id: string): Promise<void> =>
  apiFetch<undefined>(`/transactions/${id}`, { method: "DELETE" });
