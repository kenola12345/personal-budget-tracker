import type { ParsedRow, ParsedStatement } from "@template/shared";

import { isoDate, normalizeText, parseYen } from "./normalize.js";

// Yokohama Bank VISA statement, pasted from the web page. Rows are tab-separated:
//   [# or B#]  ご利用日  ご利用店名  ご利用金額  支払区分  今回回数  お支払い金額  ...
// The newer page layout has no # column: ご利用日  ご利用店名  カード  支払区分  分割回数  支払予定月  ご利用金額 ...
// Only lines that contain a date column become rows, so the cardholder name, the masked card
// number and the bank details at the top are never read, let alone stored.

const DATE = /^(\d{2})\/(\d{2})\/(\d{2})$/;
const ROW_START = /^(?:B?#)?\t?\d{2}\/\d{2}\/\d{2}\t/m;

export function detect(text: string): boolean {
  const flat = text.normalize("NFKC");
  return (flat.includes("ご利用日") && flat.includes("ご利用店名")) || ROW_START.test(flat);
}

function parseRow(tokens: string[]): ParsedRow | null {
  const at = tokens.findIndex((t) => DATE.test(t.trim()));
  if (at === -1) return null;
  const match = DATE.exec((tokens[at] ?? "").trim());
  if (!match) return null;
  const cell = (offset: number): string => (tokens[at + offset] ?? "").trim();

  const merchant = normalizeText(cell(1));
  // お支払い金額 is what the card charges in yen (foreign purchases are already converted);
  // fall back to ご利用金額 when it is blank.
  // In the newer layout cell(2) is the card holder, so the amount is the 7th column.
  const older = parseYen(cell(2)) !== null;
  const amount = older ? (parseYen(cell(5)) ?? parseYen(cell(2))) : parseYen(cell(6));
  if (merchant === "" || amount === null || amount === 0) return null;
  return {
    date: isoDate(2000 + Number(match[1]), Number(match[2]), Number(match[3])),
    merchant,
    amount,
  };
}

/** A refund row (negative) cancels the earlier charge of the same shop and amount; the rest are dropped. */
function applyRefunds(rows: ParsedRow[]): ParsedRow[] {
  const kept = rows.filter((r) => r.amount > 0);
  for (const refund of rows.filter((r) => r.amount < 0)) {
    const at = kept.findIndex((r) => r.merchant === refund.merchant && r.amount === -refund.amount);
    if (at !== -1) kept.splice(at, 1);
  }
  return kept;
}

export function parse(text: string): ParsedStatement {
  const rows = text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => parseRow(line.split("\t")))
    .filter((row): row is ParsedRow => row !== null);
  return { source: "YOKOHAMA", rows: applyRefunds(rows) };
}
