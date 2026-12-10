import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UpdateBillInput } from "@template/shared";

import { fetchStatements, updateBillDate } from "./statements.api";

export const statementKeys = { all: ["statements"] as const };

export const useStatements = () =>
  useQuery({ queryKey: statementKeys.all, queryFn: fetchStatements });

/** Moving a debit date can regroup statements, so the whole overview is refetched. */
export function useUpdateBillDate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; input: UpdateBillInput }) => updateBillDate(v.id, v.input),
    onSettled: () => queryClient.invalidateQueries({ queryKey: statementKeys.all }),
  });
}
