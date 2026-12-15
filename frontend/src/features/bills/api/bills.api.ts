import type { Bill, CreateBillInput, PayBillInput } from "@template/shared";

import { apiFetch, jsonBody } from "@/lib/api-client";

export const fetchBills = (): Promise<Bill[]> => apiFetch<Bill[]>("/bills");

export const payBill = (id: string, input: PayBillInput): Promise<Bill> =>
  apiFetch<Bill>(`/bills/${id}/pay`, { method: "POST", ...jsonBody(input) });

export const createBill = (input: CreateBillInput): Promise<Bill> =>
  apiFetch<Bill>("/bills", { method: "POST", ...jsonBody(input) });

export const deleteBill = (id: string): Promise<void> =>
  apiFetch<undefined>(`/bills/${id}`, { method: "DELETE" });
