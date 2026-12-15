import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SubscriptionStatus } from "@template/shared";

import { fetchSubscriptions, setSubscriptionStatus } from "./subscriptions.api";

export const subscriptionKeys = { all: ["subscriptions"] as const };

export const useSubscriptions = () =>
  useQuery({ queryKey: subscriptionKeys.all, queryFn: fetchSubscriptions });

export function useSetSubscriptionStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { key: string; status: SubscriptionStatus }) =>
      setSubscriptionStatus(v.key, v.status),
    onSuccess: (data) => {
      queryClient.setQueryData(subscriptionKeys.all, data);
    },
  });
}
