import { describe, expect, it } from "vitest";

import { compactYen, formatYen, parseYen } from "./money";

describe("money", () => {
  it("formats whole yen", () => {
    expect(formatYen(138377).replace(/\s/g, "")).toMatch(/138,377/);
  });

  it("shortens for the calendar", () => {
    expect(compactYen(496)).toBe("496");
    expect(compactYen(-1900)).toBe("1.9K");
    expect(compactYen(2000)).toBe("2K");
    expect(compactYen(2_700_000)).toBe("2.7M");
  });

  it("parses what people type", () => {
    expect(parseYen("1,234")).toBe(1234);
    expect(parseYen("¥ 5000")).toBe(5000);
    expect(parseYen("１２３")).toBe(123);
    expect(parseYen("12.5")).toBeNull();
    expect(parseYen("abc")).toBeNull();
    expect(parseYen("")).toBeNull();
  });
});
