import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CreateBillInput, PayBillInput } from "@template/shared";

import { createBill, deleteBill, fetchBills, payBill } from "./bills.api";

export const billKeys = { all: ["bills"] as const };

export const useBills = () => useQuery({ queryKey: billKeys.all, queryFn: fetchBills });

export function usePayBill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; input: PayBillInput }) => payBill(v.id, v.input),
    onSettled: () => queryClient.invalidateQueries({ queryKey: billKeys.all }),
  });
}

/** Added or removed bills change the statement bubbles, the history and the forecast too. */
function useBillMutation<V>(fn: (v: V) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: fn, onSettled: () => queryClient.invalidateQueries() });
}

export const useCreateBill = () => useBillMutation((input: CreateBillInput) => createBill(input));
export const useDeleteBill = () => useBillMutation((id: string) => deleteBill(id));
