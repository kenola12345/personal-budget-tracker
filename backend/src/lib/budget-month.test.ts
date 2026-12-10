import { describe, expect, it } from "vitest";

import { budgetMonthOf, lastMonths, monthRange } from "./budget-month.js";

describe("monthRange", () => {
  it("is the calendar month when the start day is 1", () => {
    expect(monthRange("2026-12", 1)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(monthRange("2027-02", 1)).toEqual({ from: "2027-02-01", to: "2027-02-28" });
  });

  it("starts on payday and ends the day before the next one", () => {
    expect(monthRange("2026-12", 25)).toEqual({ from: "2026-12-25", to: "2027-01-24" });
  });

  it("uses the last day of a short month", () => {
    expect(monthRange("2027-02", 31)).toEqual({ from: "2027-02-28", to: "2027-03-30" });
  });
});

describe("budgetMonthOf", () => {
  it("belongs to the previous month before the start day", () => {
    expect(budgetMonthOf("2026-12-10", 25)).toBe("2026-11");
    expect(budgetMonthOf("2026-12-25", 25)).toBe("2026-12");
    expect(budgetMonthOf("2027-01-03", 5)).toBe("2026-12");
    expect(budgetMonthOf("2026-12-10", 1)).toBe("2026-12");
  });
});

describe("lastMonths", () => {
  it("lists months oldest first across a year boundary", () => {
    expect(lastMonths("2027-02", 4)).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  });
});
