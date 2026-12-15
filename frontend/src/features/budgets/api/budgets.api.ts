import type { BudgetsOverview, CreateBudgetInput, UpdateBudgetInput } from "@template/shared";

import { apiFetch, jsonBody } from "@/lib/api-client";

export const fetchBudgets = (): Promise<BudgetsOverview> =>
  apiFetch<BudgetsOverview>("/budgets/progress");

export const createBudget = (input: CreateBudgetInput): Promise<BudgetsOverview> =>
  apiFetch<BudgetsOverview>("/budgets", { method: "POST", ...jsonBody(input) });

export const updateBudget = (id: string, input: UpdateBudgetInput): Promise<BudgetsOverview> =>
  apiFetch<BudgetsOverview>(`/budgets/${id}`, { method: "PATCH", ...jsonBody(input) });

export const deleteBudget = (id: string): Promise<void> =>
  apiFetch<undefined>(`/budgets/${id}`, { method: "DELETE" });
