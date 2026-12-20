import { describe, expect, it } from "vitest";

import { guessCategory } from "../lib/categorize.js";
import { parseStatement } from "./index.js";

const paypay = [
  "2026/10/2\tセブンーイレブン\t本人*\tPayPayクレジット\t1回\t496\t0\t496\t496\t0\t0\t2026/11/27",
  "2026/10/12\tＵｂｅｒ　Ｅａｔｓ\t本人*\tPayPayクレジット\t1回\t3932\t0\t3932\t3932\t0\t0\t2026/11/27",
  "2026/10/28\tＰａｙＰａｙ証券\t本人*\tPayPayクレジット\t1回\t9472\t0\t9472\t9472\t0\t0\t2026/11/27",
].join("\n");

const yokohama = [
  "お支払い日\t2026年12月10日 （木）",
  "お支払い合計額\t138,377円",
  "ご利用日\tご利用店名\tご利用金額\t支払\t今回\tお支払い金額",
  "押本　健太郎　様　ご利用分　4531-38**-****-****　（横浜バンクカードＶＩＳＡ）",
  "#\t26/10/18\tノボロック\t6,980\t１\t１\t6,980\t\t◎",
  "B#\t26/10/28\tＪＲ東日本モバイルＳｕｉｃａ●\t10,000\t１\t１\t10,000\t\t",
  "#\t26/10/18\tIN-N-OUT GARDENA (GARDENA )\t2,498\t１\t１\t2,498\t15.24\tUSD\t163.961\t10 19\t◎",
  "＜お支払金額総合計＞\t \t \t138,377",
].join("\n");

describe("parseStatement", () => {
  it("reads a PayPay card list", () => {
    const s = parseStatement(paypay);
    expect(s?.source).toBe("PAYPAY");
    expect(s?.rows).toEqual([
      { date: "2026-10-02", merchant: "セブンーイレブン", amount: 496 },
      { date: "2026-10-12", merchant: "Uber Eats", amount: 3932 },
      { date: "2026-10-28", merchant: "PayPay証券", amount: 9472 },
    ]);
  });

  it("reads a Yokohama statement and skips the header, name and total lines", () => {
    const s = parseStatement(yokohama);
    expect(s?.source).toBe("YOKOHAMA");
    expect(s?.rows).toEqual([
      { date: "2026-10-18", merchant: "ノボロック", amount: 6980 },
      { date: "2026-10-28", merchant: "JR東日本モバイルSuica●", amount: 10000 },
      { date: "2026-10-18", merchant: "IN-N-OUT GARDENA (GARDENA )", amount: 2498 },
    ]);
  });

  it("reads the newer layout and cancels a refunded charge", () => {
    const s = parseStatement(
      [
        "ご利用日\tご利用店名\tカード\t支払区分\t分割\n回数\t支払\n予定月\tご利用金額",
        "26/12/13\tＡＣＳ展覧会ショップ／ＮＦＣ\tご本人\t1回払い\t\t27/01\t2,728\t",
        "26/11/29\tＣＨＥＳＳ．ＣＯＭ ８００―３１８―２８\tご本人\t1回払い\t\t27/01\t10,229\t10,229.00\tJPY\t1.0000\t11/30",
        "26/11/29\tＣＨＥＳＳ．ＣＯＭ ８００―３１８―２８\tご本人\t1回払い\t\t27/01\t-10,229\t返品",
        "10,229.00\tJPY\t1.0000\t11/30",
      ].join("\n"),
    );
    expect(s?.rows).toEqual([
      { date: "2026-12-13", merchant: "ACS展覧会ショップ/NFC", amount: 2728 },
    ]);
  });

  it("works without the header lines", () => {
    expect(
      parseStatement("#\t26/11/09\tまいばすけっと\t1,588\t１\t１\t1,588\t\t◎")?.rows,
    ).toHaveLength(1);
  });

  it("returns null for text that is not a statement", () => {
    expect(parseStatement("hello world")).toBeNull();
  });
});

describe("guessCategory", () => {
  it("knows the usual suspects", () => {
    expect(guessCategory("Uber Eats")).toBe("delivery");
    expect(guessCategory("○○不動産 家賃")).toBe("apartment");
    expect(guessCategory("セブンーイレブン")).toBe("convenience");
    expect(guessCategory("ネットフリックス")).toBe("subscriptions");
    expect(guessCategory("PayPay証券")).toBe("investing");
    expect(guessCategory("JR東日本モバイルSuica●")).toBe("transport");
    expect(guessCategory("Amazonプライム会費")).toBe("subscriptions");
    expect(guessCategory("謎の店")).toBe("other");
  });
});
