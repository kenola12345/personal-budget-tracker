// A budget month starts on the user's month start day (e.g. payday the 25th), so "2026-12" with
// start day 25 runs 2026-12-25 .. 2027-01-24. With start day 1 it is the calendar month.
// Pure functions on "YYYY-MM" / "YYYY-MM-DD" strings, in UTC.

const pad = (n: number): string => String(n).padStart(2, "0");
const daysInMonth = (year: number, month: number): number =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

/** A start day of 31 in a 30-day month starts on the 30th. */
function startOf(year: number, month: number, startDay: number): string {
  return `${String(year)}-${pad(month)}-${pad(Math.min(startDay, daysInMonth(year, month)))}`;
}

function shift(year: number, month: number, by: number): [number, number] {
  const index = year * 12 + (month - 1) + by;
  return [Math.floor(index / 12), (index % 12) + 1];
}

function dayBefore(date: string): string {
  return new Date(new Date(`${date}T00:00:00Z`).getTime() - 86_400_000).toISOString().slice(0, 10);
}

export function monthRange(month: string, startDay: number): { from: string; to: string } {
  const [y = 0, m = 0] = month.split("-").map(Number);
  const [ny, nm] = shift(y, m, 1);
  return { from: startOf(y, m, startDay), to: dayBefore(startOf(ny, nm, startDay)) };
}

/** Which budget month `today` falls in. Before the start day it still belongs to the previous month. */
export function budgetMonthOf(today: string, startDay: number): string {
  const [y = 0, m = 0] = today.split("-").map(Number);
  const [sy, sm] = today >= startOf(y, m, startDay) ? [y, m] : shift(y, m, -1);
  return `${String(sy)}-${pad(sm)}`;
}

/** `count` months ending at `month`, oldest first. */
export function lastMonths(month: string, count: number): string[] {
  const [y = 0, m = 0] = month.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const [yy, mm] = shift(y, m, i - (count - 1));
    return `${String(yy)}-${pad(mm)}`;
  });
}
