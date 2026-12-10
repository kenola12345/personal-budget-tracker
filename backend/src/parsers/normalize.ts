/** NFKC folds full-width to half-width (ＪＲ -> JR, １ -> 1), collapses spaces, and trims. */
export function normalizeText(text: string): string {
  return text.normalize("NFKC").replace(/\s+/g, " ").trim();
}

/** "1,234" / "-1,234" / "1,234円" -> number, or null if it isn't an amount. */
export function parseYen(text: string | undefined): number | null {
  if (text === undefined) return null;
  const cleaned = normalizeText(text).replace(/[,円¥]/g, "");
  return /^-?\d+$/.test(cleaned) ? Number(cleaned) : null;
}

export function isoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * A month/day with no year (e.g. the FX date "10/19"): pick the year that puts it closest to
 * `near`. A January bill can contain December dates of the previous year.
 */
export function resolveYear(month: number, day: number, near: string): string {
  const base = new Date(`${near}T00:00:00Z`);
  const baseYear = base.getUTCFullYear();
  let best = isoDate(baseYear, month, day);
  let bestGap = Infinity;
  for (const year of [baseYear - 1, baseYear, baseYear + 1]) {
    const candidate = isoDate(year, month, day);
    const gap = Math.abs(new Date(`${candidate}T00:00:00Z`).getTime() - base.getTime());
    if (gap < bestGap) {
      best = candidate;
      bestGap = gap;
    }
  }
  return best;
}
