import { describe, expect, it } from "vitest";

import { addOneMonth, detectSubscriptions, merchantKey } from "./subscriptions.js";

const charge = (merchant: string, date: string, amount: number, currency = "JPY") => ({
  merchant,
  date,
  amount,
  currency,
  accountId: "a1",
});

describe("merchantKey", () => {
  it("ignores shop numbers, case and width", () => {
    expect(merchantKey("VONS #2154")).toBe("VONS");
    expect(merchantKey("ＶＯＮＳ  #9")).toBe("VONS");
  });
});

describe("detectSubscriptions", () => {
  it("suggests a known service after a single charge", () => {
    const found = detectSubscriptions([charge("ネットフリックス", "2026-10-22", 1590)]);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ amount: 1590, known: true, months: 1 });
  });

  it("suggests an unknown merchant that repeats with a similar amount in 2+ months", () => {
    const found = detectSubscriptions([
      charge("ジム", "2026-09-05", 8000),
      charge("ジム", "2026-10-05", 8300),
    ]);
    expect(found).toHaveLength(1);
    expect(found[0]?.known).toBe(false);
  });

  it("ignores one-offs and charges that differ too much", () => {
    expect(detectSubscriptions([charge("カフェ", "2026-10-01", 500)])).toHaveLength(0);
    expect(
      detectSubscriptions([charge("店", "2026-09-05", 1000), charge("店", "2026-10-05", 5000)]),
    ).toHaveLength(0);
  });

  it("flags a price change against the previous month", () => {
    const [sub] = detectSubscriptions([
      charge("SPOTIFY", "2026-09-10", 980),
      charge("SPOTIFY", "2026-10-10", 1080),
    ]);
    expect(sub?.amount).toBe(1080);
    expect(sub?.previousAmount).toBe(980);
  });

  it("keeps currencies apart", () => {
    const found = detectSubscriptions([
      charge("NETFLIX", "2026-10-10", 1590),
      charge("NETFLIX", "2026-10-11", 15, "USD"),
    ]);
    expect(found).toHaveLength(2);
  });
});

describe("addOneMonth", () => {
  it("clamps to a shorter month and rolls the year", () => {
    expect(addOneMonth("2026-01-31")).toBe("2026-02-28");
    expect(addOneMonth("2026-12-10")).toBe("2027-01-10");
  });
});
