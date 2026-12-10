import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { parseStatement } from "./index.js";
import { detect, parse } from "./yokohama-visa.js";

const sample = readFileSync(
  new URL("../../tests/fixtures/yokohama-visa-sample.txt", import.meta.url),
  "utf8",
);

describe("yokohama-visa parser", () => {
  it("detects its own format and nothing else", () => {
    expect(detect(sample)).toBe(true);
    expect(detect("date,merchant,amount\n2026-01-01,Shop,100")).toBe(false);
    expect(parseStatement("hello")).toBeNull();
  });

  it("reads 32 rows (11 domestic, 21 foreign) that add up to the statement total", () => {
    const s = parse(sample);
    expect(s.rows).toHaveLength(32);
    expect(s.rows.filter((r) => r.originalCurrency === null)).toHaveLength(11);
    expect(s.rows.filter((r) => r.originalCurrency !== null)).toHaveLength(21);
    expect(s.total).toBe(138377);
    expect(s.rows.reduce((sum, r) => sum + r.amount, 0)).toBe(138377);
  });

  it("reads the header: payment date and card name", () => {
    const s = parse(sample);
    expect(s.paymentDate).toBe("2026-12-10");
    expect(s.cardName).toBe("横浜バンクカード VISA");
  });

  it("normalises merchants but keeps the original text", () => {
    const row = parse(sample).rows.find((r) => r.merchantRaw === "ＪＲ東日本");
    expect(row?.merchant).toBe("JR東日本");
    expect(row?.date).toBe("2026-10-18");
    expect(row?.sourceFlag).toBe("#");
  });

  it("keeps foreign details as information: amount, currency, rate and date", () => {
    const row = parse(sample).rows.find((r) => r.merchant === "IN-N-OUT BURGER");
    expect(row).toMatchObject({
      amount: 2499, // round(15.24 * 163.961): the yen the card charged
      originalAmount: 1524, // cents
      originalCurrency: "USD",
      fxRate: 163.961,
      fxDate: "2026-10-19",
      noteFlag: "◎",
    });
  });

  it("never exposes the cardholder name or the card number", () => {
    const json = JSON.stringify(parse(sample));
    expect(json).not.toContain("◯◯");
    expect(json).not.toContain("4531");
  });

  it("reads a refund as a negative amount and resolves FX dates across new year", () => {
    const text = [
      "お支払い日\t2027年1月10日",
      "お支払い合計額\t-500円",
      "ご利用日\tご利用店名\tご利用金額",
      "#\t26/12/30\tSHOP\t-500\t1\t1\t-500\t\t\t3.00\tUSD\t160.0\t12/31\t",
    ].join("\n");
    const s = parse(text);
    expect(s.rows[0]).toMatchObject({ amount: -500, fxDate: "2026-12-31" });
    expect(s.total).toBe(-500);
  });
});
