import { describe, expect, it } from "vitest";

import { parseAmount } from "./money";

describe("parseAmount", () => {
  it("handles currencies without decimals", () => {
    expect(parseAmount("1,240,500", "JPY")).toBe(1240500);
    expect(parseAmount("12.5", "JPY")).toBeNull();
  });

  it("converts decimals to the smallest unit exactly", () => {
    expect(parseAmount("2,450.00", "USD")).toBe(245000);
    expect(parseAmount("0.1", "USD")).toBe(10);
    expect(parseAmount("15.239", "USD")).toBeNull();
  });

  it("rejects garbage and keeps the sign", () => {
    expect(parseAmount("abc", "USD")).toBeNull();
    expect(parseAmount("", "USD")).toBeNull();
    expect(parseAmount("-100", "JPY")).toBe(-100);
  });
});
