import { z } from "zod";

import type { CurrencyCode } from "./currency.js";

export const SUBSCRIPTION_STATUSES = ["SUGGESTED", "CONFIRMED", "DISMISSED", "CANCELLED"] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const subscriptionKeyParamsSchema = z.object({ key: z.string().min(1).max(200) });
export const setSubscriptionStatusSchema = z.object({ status: z.enum(SUBSCRIPTION_STATUSES) });
export type SetSubscriptionStatusInput = z.infer<typeof setSubscriptionStatusSchema>;

export type Subscription = {
  /** Normalised merchant name; the id used to confirm or dismiss it. */
  key: string;
  name: string;
  status: SubscriptionStatus;
  /** The latest charge. */
  amount: number;
  currency: CurrencyCode;
  accountId: string;
  accountName: string;
  lastChargedOn: string;
  /** One month after the last charge (subscriptions are treated as monthly). */
  nextExpected: string;
  /** The charge before the latest one, when it was a different amount (price change badge). */
  previousAmount: number | null;
  /** In how many different months it was charged. */
  months: number;
  /** Matched a well-known service name (otherwise it repeated with a similar amount). */
  known: boolean;
};

export type SubscriptionTotal = { currency: CurrencyCode; monthly: number; yearly: number };

export type SubscriptionsOverview = {
  items: Subscription[];
  /** Confirmed subscriptions only. */
  confirmed: SubscriptionTotal[];
  /** What the suggestions would add if you confirmed them all. */
  suggested: SubscriptionTotal[];
};
