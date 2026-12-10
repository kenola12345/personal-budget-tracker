import { CURRENCIES, type CurrencyCode } from "@template/shared";

/**
 * Amounts are integers in the currency's smallest unit (yen, cents). These helpers are the only
 * place that turns them into text and back. They never convert between currencies.
 */
export function formatMoney(amount: number, currency: CurrencyCode): string {
  const { decimals } = CURRENCIES[currency];
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount / 10 ** decimals);
}

/** "1,234.56" -> 123456 (USD). Returns null for anything that isn't a valid amount in `currency`. */
export function parseAmount(text: string, currency: CurrencyCode): number | null {
  const { decimals } = CURRENCIES[currency];
  const cleaned = text.replace(/[,\s]/g, "");
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(cleaned);
  if (!match) return null;
  const [, sign = "", whole = "", fraction = ""] = match;
  if (fraction.length > decimals) return null;
  // String math, not parseFloat: 0.1 + 0.2 style errors must never reach money.
  const minor = Number(whole + fraction.padEnd(decimals, "0"));
  if (!Number.isSafeInteger(minor) || minor > 2147483647) return null;
  return sign ? -minor : minor;
}

/** 245000 (USD) -> "2450.00": the value to prefill into an amount input. */
export function toInputAmount(amount: number, currency: CurrencyCode): string {
  const { decimals } = CURRENCIES[currency];
  return decimals === 0 ? String(amount) : (amount / 10 ** decimals).toFixed(decimals);
}
