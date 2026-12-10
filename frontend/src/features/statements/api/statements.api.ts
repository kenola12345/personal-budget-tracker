import type { Bill, StatementsOverview, UpdateBillInput } from "@template/shared";

import { apiFetch, jsonBody } from "@/lib/api-client";

export const fetchStatements = (): Promise<StatementsOverview> =>
  apiFetch<StatementsOverview>("/statements");

export const updateBillDate = (id: string, input: UpdateBillInput): Promise<Bill> =>
  apiFetch<Bill>(`/bills/${id}`, { method: "PATCH", ...jsonBody(input) });
