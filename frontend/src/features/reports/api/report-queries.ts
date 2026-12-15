import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CurrencyCode, UpdateTransactionInput } from "@template/shared";

import {
  clearNetWorth,
  deleteMonthTransaction,
  fetchForecast,
  fetchHistory,
  fetchMonthly,
  fetchTransactionsBetween,
  fetchTrend,
  setNetWorth,
  updateMonthTransaction,
} from "./reports.api";

export const reportKeys = {
  all: ["reports"] as const,
  monthly: (currency: CurrencyCode) => [...reportKeys.all, "monthly", currency] as const,
  history: (currency: CurrencyCode, months: number) =>
    [...reportKeys.all, "history", currency, months] as const,
  trend: (currency: CurrencyCode, months: number) =>
    [...reportKeys.all, "trend", currency, months] as const,
};

export const useMonthlyReport = (currency: CurrencyCode) =>
  useQuery({ queryKey: reportKeys.monthly(currency), queryFn: () => fetchMonthly(currency) });

export const useTrendReport = (currency: CurrencyCode, months: number) =>
  useQuery({
    queryKey: reportKeys.trend(currency, months),
    queryFn: () => fetchTrend(currency, months),
  });

export const useHistory = (currency: CurrencyCode, months: number) =>
  useQuery({
    queryKey: reportKeys.history(currency, months),
    queryFn: () => fetchHistory(currency, months),
  });

export const useMonthTransactions = (from: string, to: string) =>
  useQuery({
    queryKey: [...reportKeys.all, "month-transactions", from, to] as const,
    queryFn: () => fetchTransactionsBetween(from, to),
  });

/** Type in (or reset) a month's net worth; the months before it are re-estimated from it. */
export function useNetWorthEdit(currency: CurrencyCode) {
  const queryClient = useQueryClient();
  const done = () => queryClient.invalidateQueries({ queryKey: reportKeys.all });
  return {
    set: useMutation({
      mutationFn: (v: { month: string; amount: number }) =>
        setNetWorth(v.month, currency, v.amount),
      onSettled: done,
    }),
    clear: useMutation({
      mutationFn: (month: string) => clearNetWorth(month, currency),
      onSettled: done,
    }),
  };
}

/**
 * Fix or remove a purchase while looking back at a month. Everything that is derived from
 * transactions (history, statements, balances' lists) is refetched, so nothing stays stale.
 */
export function useMonthTransactionEdit() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries();
  return {
    update: useMutation({
      mutationFn: (v: { id: string; input: UpdateTransactionInput }) =>
        updateMonthTransaction(v.id, v.input),
      onSettled: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => deleteMonthTransaction(id),
      onSettled: refresh,
    }),
  };
}

export const useForecast = (currency: CurrencyCode, goal: number) =>
  useQuery({
    queryKey: [...reportKeys.all, "forecast", currency, goal] as const,
    queryFn: () => fetchForecast(currency, goal),
  });
