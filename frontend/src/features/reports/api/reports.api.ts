import type {
  CurrencyCode,
  HistoryReport,
  MonthForecast,
  MonthlyReport,
  Transaction,
  TrendReport,
  UpdateTransactionInput,
} from "@template/shared";

import { apiFetch, jsonBody } from "@/lib/api-client";

export const fetchMonthly = (currency: CurrencyCode): Promise<MonthlyReport> =>
  apiFetch<MonthlyReport>(`/reports/monthly?currency=${currency}`);

export const fetchTrend = (currency: CurrencyCode, months: number): Promise<TrendReport> =>
  apiFetch<TrendReport>(`/reports/trend?currency=${currency}&months=${String(months)}`);

export const fetchHistory = (currency: CurrencyCode, months: number): Promise<HistoryReport> =>
  apiFetch<HistoryReport>(`/reports/history?currency=${currency}&months=${String(months)}`);

/** Everything in one date range (the history asks for one month to explain a point on the chart). */
export const fetchTransactionsBetween = (from: string, to: string): Promise<Transaction[]> =>
  apiFetch<Transaction[]>(`/transactions?from=${from}&to=${to}&limit=200`);

export const setNetWorth = (
  month: string,
  currency: CurrencyCode,
  amount: number,
): Promise<unknown> =>
  apiFetch<unknown>(`/reports/net-worth/${month}`, {
    method: "PUT",
    ...jsonBody({ currency, amount }),
  });

export const clearNetWorth = (month: string, currency: CurrencyCode): Promise<unknown> =>
  apiFetch<unknown>(`/reports/net-worth/${month}?currency=${currency}`, { method: "DELETE" });

export const updateMonthTransaction = (
  id: string,
  input: UpdateTransactionInput,
): Promise<Transaction> =>
  apiFetch<Transaction>(`/transactions/${id}`, { method: "PATCH", ...jsonBody(input) });

export const deleteMonthTransaction = (id: string): Promise<void> =>
  apiFetch<undefined>(`/transactions/${id}`, { method: "DELETE" });

export const fetchForecast = (currency: CurrencyCode, goal: number): Promise<MonthForecast> =>
  apiFetch<MonthForecast>(`/reports/forecast?currency=${currency}&goal=${String(goal)}`);
