import type {
  ChangeRecurringInput,
  CreateRecurringInput,
  RecurringItem,
  UpdateRecurringInput,
} from "@template/shared";

import { apiFetch, jsonBody } from "@/lib/api-client";

export const fetchRecurring = (): Promise<RecurringItem[]> =>
  apiFetch<RecurringItem[]>("/recurring");

export const createRecurring = (input: CreateRecurringInput): Promise<RecurringItem> =>
  apiFetch<RecurringItem>("/recurring", { method: "POST", ...jsonBody(input) });

export const updateRecurring = (id: string, input: UpdateRecurringInput): Promise<RecurringItem> =>
  apiFetch<RecurringItem>(`/recurring/${id}`, { method: "PATCH", ...jsonBody(input) });

export const deleteRecurring = (id: string): Promise<void> =>
  apiFetch<undefined>(`/recurring/${id}`, { method: "DELETE" });

export const changeRecurring = (id: string, input: ChangeRecurringInput): Promise<RecurringItem> =>
  apiFetch<RecurringItem>(`/recurring/${id}/change`, { method: "POST", ...jsonBody(input) });

export const setOverride = (id: string, month: string, amount: number): Promise<RecurringItem> =>
  apiFetch<RecurringItem>(`/recurring/${id}/overrides/${month}`, {
    method: "PUT",
    ...jsonBody({ amount }),
  });

export const clearOverride = (id: string, month: string): Promise<RecurringItem> =>
  apiFetch<RecurringItem>(`/recurring/${id}/overrides/${month}`, { method: "DELETE" });
