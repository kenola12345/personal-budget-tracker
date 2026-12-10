// Pure date helpers for recurring items. Dates are "YYYY-MM-DD" strings handled in UTC so the
// result never shifts with the server's time zone.

export type Schedule = {
  frequency: "MONTHLY" | "YEARLY" | "WEEKLY";
  dayOfMonth: number | null;
  monthOfYear: number | null;
  dayOfWeek: number | null;
};

const iso = (d: Date): string => d.toISOString().slice(0, 10);
const daysInMonth = (year: number, month: number): number =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();
const clamped = (year: number, month: number, day: number): Date =>
  new Date(Date.UTC(year, month - 1, Math.min(day, daysInMonth(year, month))));

export type Period = { startMonth: string | null; endMonth: string | null };

/** Is the item running in the month this date falls in? Start/end are inclusive months. */
export function inPeriod(item: Period, date: string): boolean {
  const month = date.slice(0, 7);
  return (
    (!item.startMonth || month >= item.startMonth) && (!item.endMonth || month <= item.endMonth)
  );
}

/** Every date the item falls due in [from, to] (inclusive), ignoring its start/end months. */
export function occurrencesBetween(item: Schedule, from: string, to: string): string[] {
  const start = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  const out: string[] = [];
  if (item.frequency === "WEEKLY") {
    for (let t = start.getTime(); t <= end.getTime(); t += 86_400_000) {
      if (new Date(t).getUTCDay() === (item.dayOfWeek ?? 0)) out.push(iso(new Date(t)));
    }
    return out;
  }
  let year = start.getUTCFullYear();
  let month = start.getUTCMonth() + 1;
  while (
    year < end.getUTCFullYear() ||
    (year === end.getUTCFullYear() && month <= end.getUTCMonth() + 1)
  ) {
    if (item.frequency === "MONTHLY" || month === (item.monthOfYear ?? 1)) {
      const date = iso(clamped(year, month, item.dayOfMonth ?? 1));
      if (date >= from && date <= to) out.push(date);
    }
    [year, month] = month === 12 ? [year + 1, 1] : [year, month + 1];
  }
  return out;
}

/** The first date on or after `today` on which the item falls due. A short month uses its last day. */
export function nextOccurrence(item: Schedule, today: string): string {
  const now = new Date(`${today}T00:00:00Z`);
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;

  if (item.frequency === "WEEKLY") {
    const delta = ((item.dayOfWeek ?? 0) - now.getUTCDay() + 7) % 7;
    return iso(new Date(now.getTime() + delta * 86_400_000));
  }
  const day = item.dayOfMonth ?? 1;
  if (item.frequency === "MONTHLY") {
    const thisMonth = clamped(year, month, day);
    return iso(
      thisMonth >= now ? thisMonth : clamped(month === 12 ? year + 1 : year, (month % 12) + 1, day),
    );
  }
  const m = item.monthOfYear ?? 1;
  const thisYear = clamped(year, m, day);
  return iso(thisYear >= now ? thisYear : clamped(year + 1, m, day));
}

export const todayUtc = (): string => iso(new Date());

export function daysBetween(from: string, to: string): number {
  return Math.round(
    (new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / 86_400_000,
  );
}
