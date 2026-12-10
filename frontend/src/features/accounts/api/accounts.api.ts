import type {
  Account,
  AccountGroup,
  BalanceSnapshot,
  BalancesSummary,
  CreateAccountInput,
  CurrencyInfo,
  GroupInput,
  UpdateAccountInput,
} from "@template/shared";

import { apiFetch, jsonBody } from "@/lib/api-client";

export const fetchSummary = (): Promise<BalancesSummary> =>
  apiFetch<BalancesSummary>("/balances/summary");

export const fetchCurrencies = (): Promise<CurrencyInfo[]> =>
  apiFetch<CurrencyInfo[]>("/currencies");

export const createAccount = (input: CreateAccountInput): Promise<Account> =>
  apiFetch<Account>("/accounts", { method: "POST", ...jsonBody(input) });

export const updateAccount = (id: string, input: UpdateAccountInput): Promise<Account> =>
  apiFetch<Account>(`/accounts/${id}`, { method: "PATCH", ...jsonBody(input) });

export const deleteAccount = (id: string): Promise<void> =>
  apiFetch<undefined>(`/accounts/${id}`, { method: "DELETE" });

export const saveOrder = (ids: string[]): Promise<void> =>
  apiFetch<undefined>("/accounts/order", { method: "PUT", ...jsonBody({ ids }) });

export const recordBalance = (id: string, amount: number): Promise<BalanceSnapshot> =>
  apiFetch<BalanceSnapshot>(`/accounts/${id}/balance`, { method: "POST", ...jsonBody({ amount }) });

export const createGroup = (input: GroupInput): Promise<AccountGroup> =>
  apiFetch<AccountGroup>("/account-groups", { method: "POST", ...jsonBody(input) });

export const deleteGroup = (id: string): Promise<void> =>
  apiFetch<undefined>(`/account-groups/${id}`, { method: "DELETE" });

export const fetchBalanceHistory = (id: string): Promise<BalanceSnapshot[]> =>
  apiFetch<BalanceSnapshot[]>(`/accounts/${id}/balance-history`);
