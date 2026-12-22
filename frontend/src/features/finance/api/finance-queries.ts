import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  CreateAccountInput,
  CreateExpenseInput,
  CreateIncomeInput,
  UpdateAccountInput,
  UpdateExpenseInput,
  UpdateIncomeInput,
} from "@template/shared";

import * as api from "./finance.api";

export const financeKeys = {
  all: ["finance"] as const,
  overview: (month: string) => ["finance", "overview", month] as const,
  expenses: (month: string) => ["finance", "expenses", month] as const,
  incomes: (month: string) => ["finance", "incomes", month] as const,
};

// Overview and incomes keep the last month on screen while the next one loads, so switching months
// doesn't flash the skeleton. Expenses don't: the day sheet would call a day empty using old data.
export const useOverview = (month: string) =>
  useQuery({
    queryKey: financeKeys.overview(month),
    queryFn: () => api.fetchOverview(month),
    placeholderData: keepPreviousData,
  });
export const useExpenses = (month: string) =>
  useQuery({ queryKey: financeKeys.expenses(month), queryFn: () => api.fetchExpenses(month) });
export const useIncomes = (month: string) =>
  useQuery({
    queryKey: financeKeys.incomes(month),
    queryFn: () => api.fetchIncomes(month),
    placeholderData: keepPreviousData,
  });

/** Any change can move totals, the calendar and the lists, so everything finance-related refetches. */
function useChange<V, R>(fn: (v: V) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: financeKeys.all }),
  });
}

export const useCreateAccount = () => useChange((i: CreateAccountInput) => api.createAccount(i));
export const useUpdateAccount = () =>
  useChange((v: { id: string; input: UpdateAccountInput }) => api.updateAccount(v.id, v.input));
export const useDeleteAccount = () => useChange((id: string) => api.deleteAccount(id));

export const useCreateExpense = () => useChange((i: CreateExpenseInput) => api.createExpense(i));
export const useUpdateExpense = () =>
  useChange((v: { id: string; input: UpdateExpenseInput }) => api.updateExpense(v.id, v.input));
export const useDeleteExpense = () => useChange((id: string) => api.deleteExpense(id));
export const useImportStatement = () => useChange((text: string) => api.importStatement(text));

export const useCreateIncome = () => useChange((i: CreateIncomeInput) => api.createIncome(i));
export const useUpdateIncome = () =>
  useChange((v: { id: string; input: UpdateIncomeInput }) => api.updateIncome(v.id, v.input));
export const useDeleteIncome = () => useChange((id: string) => api.deleteIncome(id));
