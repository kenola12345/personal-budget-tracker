import type { Bill, PayBillInput } from "@template/shared";

import { apiFetch, jsonBody } from "@/lib/api-client";

export const fetchBills = (): Promise<Bill[]> => apiFetch<Bill[]>("/bills");

export const payBill = (id: string, input: PayBillInput): Promise<Bill> =>
  apiFetch<Bill>(`/bills/${id}/pay`, { method: "POST", ...jsonBody(input) });
