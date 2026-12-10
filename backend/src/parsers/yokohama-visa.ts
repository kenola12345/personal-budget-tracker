import {
  CURRENCIES,
  type ParsedRow,
  type ParsedStatement,
  type PaymentType,
} from "@template/shared";

import { isoDate, normalizeText, parseYen, resolveYear } from "./normalize.js";

// Pure functions: no Prisma, no HTTP. Each statement format is one module with detect + parse.
// Row columns (tab-separated), counted from the date:
//   0 ご利用日  1 ご利用店名  2 ご利用金額  3 支払区分  4 今回回数  5 お支払い金額  6 (総額)  7 (手数料)
//   8 現地通貨額  9 略称  10 換算レート  11 換算日  12 備考   — and the row marker (#, B#) sits before the date.

export const FORMAT = "yokohama-visa";

export function detect(text: string): boolean {
  return text.includes("ご利用日") && text.includes("ご利用店名") && text.includes("ご利用金額");
}

const DATE_TOKEN = /^(\d{2})\/(\d{2})\/(\d{2})$/;
const MONTH_DAY = /^(\d{1,2})\/(\d{1,2})$/;

function paymentTypeOf(code: string, count: number | null): PaymentType {
  if (code === "1") return "ONE_TIME";
  // Assumption: any other code is an instalment (分割) unless it says revolving (リボ).
  if (code.includes("リボ")) return "REVOLVING";
  return count !== null && count > 0 ? "INSTALLMENT" : "ONE_TIME";
}

function parseRow(tokens: string[]): ParsedRow | null {
  const at = tokens.findIndex((t) => DATE_TOKEN.test(t.trim()));
  if (at === -1) return null;
  const match = DATE_TOKEN.exec((tokens[at] ?? "").trim());
  if (!match) return null;
  const cell = (offset: number): string => (tokens[at + offset] ?? "").trim();

  const merchantRaw = cell(1);
  // お支払い金額 is what counts toward the bill; fall back to ご利用金額 when it is blank.
  const amount = parseYen(cell(5)) ?? parseYen(cell(2));
  if (merchantRaw === "" || amount === null) return null;

  const code = normalizeText(cell(3));
  const count = parseYen(cell(4));
  const paymentType = paymentTypeOf(code, count);

  const currencyCode = normalizeText(cell(9)).toUpperCase();
  const localText = normalizeText(cell(8)).replace(/,/g, "");
  let originalAmount: number | null = null;
  let originalCurrency: string | null = null;
  let fxRate: number | null = null;
  let fxDate: string | null = null;
  if (/^[A-Z]{3}$/.test(currencyCode) && /^-?\d+(\.\d+)?$/.test(localText)) {
    // Foreign details are kept as information only; the yen the card charged is what counts.
    const decimals =
      (CURRENCIES as Record<string, { decimals: number } | undefined>)[currencyCode]?.decimals ?? 2;
    originalAmount = Math.round(Number(localText) * 10 ** decimals);
    originalCurrency = currencyCode;
    const rate = Number(normalizeText(cell(10)).replace(/,/g, ""));
    fxRate = Number.isFinite(rate) && rate > 0 ? rate : null;
    const md = MONTH_DAY.exec(normalizeText(cell(11)));
    const usageDate = isoDate(2000 + Number(match[1]), Number(match[2]), Number(match[3]));
    if (md) fxDate = resolveYear(Number(md[1]), Number(md[2]), usageDate);
  }

  const mark = tokens.slice(0, at).join("").trim();
  const note = cell(12);
  return {
    date: isoDate(2000 + Number(match[1]), Number(match[2]), Number(match[3])),
    merchant: normalizeText(merchantRaw),
    merchantRaw,
    amount,
    paymentType,
    installmentNo: paymentType === "INSTALLMENT" ? count : null,
    installmentTotal: null,
    originalAmount,
    originalCurrency,
    fxRate,
    fxDate,
    sourceFlag: mark || null,
    noteFlag: note || null,
  };
}

export function parse(text: string): ParsedStatement {
  const normalized = text.replace(/\r\n?/g, "\n");

  const dateMatch = /お支払い日[\s:：]*(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日/.exec(
    normalized.normalize("NFKC"),
  );
  const paymentDate = dateMatch
    ? isoDate(Number(dateMatch[1]), Number(dateMatch[2]), Number(dateMatch[3]))
    : "";

  const totalMatch =
    /お支払い合計額[\s:：]*(-?[\d,]+)\s*円?/.exec(normalized.normalize("NFKC")) ??
    /お支払金額総合計[＞>\s:：]*(-?[\d,]+)/.exec(normalized.normalize("NFKC"));
  const total = totalMatch ? parseYen(totalMatch[1]) : null;

  const nameMatch = /カード名称[\t :：]+(.+)/.exec(normalized);
  const cardName = nameMatch?.[1] ? normalizeText(nameMatch[1]) : null;

  // Cardholder lines ("◯◯ 様 ご利用分"), the masked card number and bank details are skipped:
  // only lines with a date column become rows, so none of those are ever stored.
  const rows = normalized
    .split("\n")
    .map((line) => parseRow(line.split("\t")))
    .filter((row): row is ParsedRow => row !== null);

  return { format: FORMAT, cardName, paymentDate, total, rows };
}
