import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PayBillInput } from "@template/shared";

import { fetchBills, payBill } from "./bills.api";

export const billKeys = { all: ["bills"] as const };

export const useBills = () => useQuery({ queryKey: billKeys.all, queryFn: fetchBills });

export function usePayBill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; input: PayBillInput }) => payBill(v.id, v.input),
    onSettled: () => queryClient.invalidateQueries({ queryKey: billKeys.all }),
  });
}
