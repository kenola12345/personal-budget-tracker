import type { SubscriptionsOverview, SubscriptionStatus } from "@template/shared";

import { apiFetch, jsonBody } from "@/lib/api-client";

export const fetchSubscriptions = (): Promise<SubscriptionsOverview> =>
  apiFetch<SubscriptionsOverview>("/subscriptions");

export const setSubscriptionStatus = (
  key: string,
  status: SubscriptionStatus,
): Promise<SubscriptionsOverview> =>
  apiFetch<SubscriptionsOverview>(`/subscriptions/${encodeURIComponent(key)}`, {
    method: "PATCH",
    ...jsonBody({ status }),
  });
