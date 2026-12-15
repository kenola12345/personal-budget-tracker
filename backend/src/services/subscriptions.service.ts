import type {
  CurrencyCode,
  SetSubscriptionStatusInput,
  Subscription,
  SubscriptionsOverview,
  SubscriptionTotal,
} from "@template/shared";

import { prisma } from "../lib/prisma.js";
import { addOneMonth, detectSubscriptions } from "../lib/subscriptions.js";

// Detection looks at about 14 months of charges: enough for a yearly review, not the whole history.
const LOOKBACK_DAYS = 430;

function totals(items: Subscription[]): SubscriptionTotal[] {
  const byCurrency = new Map<CurrencyCode, number>();
  for (const s of items) byCurrency.set(s.currency, (byCurrency.get(s.currency) ?? 0) + s.amount);
  return [...byCurrency.entries()].map(([currency, monthly]) => ({
    currency,
    monthly,
    yearly: monthly * 12,
  }));
}

/** Subscriptions found in the user's charges, with their confirm / dismiss decisions applied. */
export async function listSubscriptions(userId: string): Promise<SubscriptionsOverview> {
  const since = new Date(Date.now() - LOOKBACK_DAYS * 86_400_000);
  const [rows, decisions, accounts] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId, direction: "OUT", date: { gte: since } },
      select: { merchant: true, date: true, amount: true, accountId: true },
    }),
    prisma.subscription.findMany({ where: { userId } }),
    prisma.account.findMany({
      where: { userId },
      select: { id: true, name: true, currency: true },
    }),
  ]);
  const account = new Map(accounts.map((a) => [a.id, a]));
  const status = new Map(decisions.map((d) => [d.merchantKey, d.status]));

  const candidates = detectSubscriptions(
    rows.flatMap((t) => {
      const acc = account.get(t.accountId);
      return acc
        ? [
            {
              merchant: t.merchant,
              date: t.date.toISOString().slice(0, 10),
              amount: t.amount,
              currency: acc.currency,
              accountId: t.accountId,
            },
          ]
        : [];
    }),
  );

  const order = { CONFIRMED: 0, SUGGESTED: 1, CANCELLED: 2, DISMISSED: 3 } as const;
  const items = candidates
    .map((c): Subscription => ({
      key: c.key,
      name: c.name,
      status: status.get(c.key) ?? "SUGGESTED",
      amount: c.amount,
      currency: c.currency as CurrencyCode,
      accountId: c.accountId,
      accountName: account.get(c.accountId)?.name ?? "",
      lastChargedOn: c.lastChargedOn,
      nextExpected: addOneMonth(c.lastChargedOn),
      previousAmount: c.previousAmount,
      months: c.months,
      known: c.known,
    }))
    .filter((s) => s.status !== "DISMISSED")
    .sort((a, b) => order[a.status] - order[b.status] || b.amount - a.amount);

  return {
    items,
    confirmed: totals(items.filter((s) => s.status === "CONFIRMED")),
    suggested: totals(items.filter((s) => s.status === "SUGGESTED")),
  };
}

/** Confirm, dismiss, cancel or reset a detected subscription. Dismissed ones are not suggested again. */
export async function setSubscriptionStatus(
  userId: string,
  key: string,
  input: SetSubscriptionStatusInput,
): Promise<SubscriptionsOverview> {
  await prisma.subscription.upsert({
    where: { userId_merchantKey: { userId, merchantKey: key } },
    create: { userId, merchantKey: key, status: input.status },
    update: { status: input.status },
  });
  return listSubscriptions(userId);
}
