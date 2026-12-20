import type {
  Account,
  CreateAccountInput,
  CreateExpenseInput,
  CreateIncomeInput,
  Expense,
  ImportResult,
  Income,
  Overview,
  UpdateAccountInput,
  UpdateExpenseInput,
  UpdateIncomeInput,
} from "@template/shared";

import { apiFetch, jsonBody } from "@/lib/api-client";

export const fetchOverview = (month: string): Promise<Overview> =>
  apiFetch<Overview>(`/overview?month=${month}`);
export const fetchExpenses = (month: string): Promise<Expense[]> =>
  apiFetch<Expense[]>(`/expenses?month=${month}`);
export const fetchIncomes = (month: string): Promise<Income[]> =>
  apiFetch<Income[]>(`/incomes?month=${month}`);

export const createAccount = (input: CreateAccountInput): Promise<Account> =>
  apiFetch<Account>("/accounts", { method: "POST", ...jsonBody(input) });
export const updateAccount = (id: string, input: UpdateAccountInput): Promise<Account> =>
  apiFetch<Account>(`/accounts/${id}`, { method: "PATCH", ...jsonBody(input) });
export const deleteAccount = (id: string): Promise<void> =>
  apiFetch<undefined>(`/accounts/${id}`, { method: "DELETE" });

export const createExpense = (input: CreateExpenseInput): Promise<Expense> =>
  apiFetch<Expense>("/expenses", { method: "POST", ...jsonBody(input) });
export const updateExpense = (id: string, input: UpdateExpenseInput): Promise<Expense> =>
  apiFetch<Expense>(`/expenses/${id}`, { method: "PATCH", ...jsonBody(input) });
export const deleteExpense = (id: string): Promise<void> =>
  apiFetch<undefined>(`/expenses/${id}`, { method: "DELETE" });
export const importStatement = (text: string): Promise<ImportResult> =>
  apiFetch<ImportResult>("/imports", { method: "POST", ...jsonBody({ text }) });

export const createIncome = (input: CreateIncomeInput): Promise<Income> =>
  apiFetch<Income>("/incomes", { method: "POST", ...jsonBody(input) });
export const updateIncome = (id: string, input: UpdateIncomeInput): Promise<Income> =>
  apiFetch<Income>(`/incomes/${id}`, { method: "PATCH", ...jsonBody(input) });
export const deleteIncome = (id: string): Promise<void> =>
  apiFetch<undefined>(`/incomes/${id}`, { method: "DELETE" });
