import type { BalancesSummary, CurrencyTotal } from "@template/shared";

import { prisma } from "../lib/prisma.js";
import { listGroups } from "./account-groups.service.js";
import { listAccounts } from "./accounts.service.js";

/**
 * Everything the Balances page needs. Totals are one per currency and are NEVER converted or
 * added across currencies. Within a currency, cards hold negative balances, so the sum is net worth.
 */
export async function getSummary(userId: string): Promise<BalancesSummary> {
  const [accounts, groups, user] = await Promise.all([
    listAccounts(userId),
    listGroups(userId),
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { mainCurrency: true } }),
  ]);

  const sums = new Map<string, number>([[user.mainCurrency, 0]]);
  for (const a of accounts) {
    if (a.archived || !a.includeInTotal) continue;
    sums.set(a.currency, (sums.get(a.currency) ?? 0) + (a.balance ?? 0));
  }

  const totals = [...sums.entries()]
    .map(([currency, amount]) => ({ currency, amount }) as CurrencyTotal)
    // Main currency first, the rest alphabetically.
    .sort((x, y) =>
      x.currency === user.mainCurrency
        ? -1
        : y.currency === user.mainCurrency
          ? 1
          : x.currency.localeCompare(y.currency),
    );

  return { accounts, groups, totals };
}
