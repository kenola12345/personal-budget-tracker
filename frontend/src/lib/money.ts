/** Everything is whole yen. These helpers are the only place amounts turn into text and back. */
export function formatYen(amount: number): string {
  return new Intl.NumberFormat("ja-JP", {
    style: "currency",
    currency: "JPY",
    maximumFractionDigits: 0,
  }).format(amount);
}

/** 1900 -> "1.9K", 2700000 -> "2.7M", 496 -> "496": short enough for a calendar cell. */
export function compactYen(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) return `${trim(abs / 1_000_000)}M`;
  if (abs >= 1000) return `${trim(abs / 1000)}K`;
  return String(abs);
}
/** compactYen with the currency: 1900 -> "¥1.9K". */
export function compactCurrency(amount: number): string {
  return `¥${compactYen(amount)}`;
}
const trim = (n: number): string => n.toFixed(1).replace(/\.0$/, "");

/** "1,234" / "¥1234" -> 1234. Returns null for anything that is not a whole-yen amount. */
export function parseYen(text: string): number | null {
  const cleaned = text.normalize("NFKC").replace(/[,\s¥円]/g, "");
  if (!/^-?\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isSafeInteger(n) && Math.abs(n) <= 2_000_000_000 ? n : null;
}
