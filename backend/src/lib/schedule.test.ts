import { describe, expect, it } from "vitest";

import { daysBetween, nextOccurrence } from "./schedule.js";

const monthly = (dayOfMonth: number) => ({
  frequency: "MONTHLY" as const,
  dayOfMonth,
  monthOfYear: null,
  dayOfWeek: null,
});

describe("nextOccurrence", () => {
  it("monthly: later this month, today counts, otherwise next month", () => {
    expect(nextOccurrence(monthly(25), "2026-12-10")).toBe("2026-12-25");
    expect(nextOccurrence(monthly(10), "2026-12-10")).toBe("2026-12-10");
    expect(nextOccurrence(monthly(5), "2026-12-10")).toBe("2027-01-05");
  });

  it("monthly: a short month uses its last day", () => {
    expect(nextOccurrence(monthly(31), "2027-02-10")).toBe("2027-02-28");
    expect(nextOccurrence(monthly(31), "2028-02-10")).toBe("2028-02-29");
    expect(nextOccurrence(monthly(30), "2026-12-31")).toBe("2027-01-30");
  });

  it("yearly: this year if still ahead, otherwise next year", () => {
    const yearly = {
      frequency: "YEARLY" as const,
      dayOfMonth: 15,
      monthOfYear: 3,
      dayOfWeek: null,
    };
    expect(nextOccurrence(yearly, "2026-01-01")).toBe("2026-03-15");
    expect(nextOccurrence(yearly, "2026-12-10")).toBe("2027-03-15");
  });

  it("weekly: counts today, wraps over the weekend", () => {
    const friday = {
      frequency: "WEEKLY" as const,
      dayOfMonth: null,
      monthOfYear: null,
      dayOfWeek: 5,
    };
    expect(nextOccurrence(friday, "2026-12-10")).toBe("2026-12-11"); // Thursday -> Friday
    expect(nextOccurrence(friday, "2026-12-11")).toBe("2026-12-11");
    expect(nextOccurrence(friday, "2026-12-12")).toBe("2026-12-18");
  });
});

describe("daysBetween", () => {
  it("counts calendar days, negative when past", () => {
    expect(daysBetween("2026-12-10", "2026-12-25")).toBe(15);
    expect(daysBetween("2026-12-10", "2026-12-05")).toBe(-5);
  });
});
