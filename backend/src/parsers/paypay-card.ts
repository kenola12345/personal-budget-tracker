import type { ParsedRow, ParsedStatement } from "@template/shared";

import { isoDate, normalizeText, parseYen } from "./normalize.js";

// PayPay Card usage list, pasted from the web page. Rows are tab-separated:
//   利用日  利用店名  本人/家族  支払い方法  回数  利用金額  ...

const DATE = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/;

export function detect(text: string): boolean {
  const flat = text.normalize("NFKC");
  return /^\d{4}\/\d{1,2}\/\d{1,2}\t/m.test(flat) && flat.includes("PayPayクレジット");
}

function parseRow(tokens: string[]): ParsedRow | null {
  const match = DATE.exec((tokens[0] ?? "").trim());
  if (!match) return null;
  const merchant = normalizeText(tokens[1] ?? "");
  const amount = parseYen(tokens[5]);
  if (merchant === "" || amount === null || amount <= 0) return null;
  return {
    date: isoDate(Number(match[1]), Number(match[2]), Number(match[3])),
    merchant,
    amount,
  };
}

export function parse(text: string): ParsedStatement {
  const rows = text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => parseRow(line.split("\t")))
    .filter((row): row is ParsedRow => row !== null);
  return { source: "PAYPAY", rows };
}
