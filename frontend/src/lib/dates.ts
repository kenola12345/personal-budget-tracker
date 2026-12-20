// Dates are "YYYY-MM-DD" / "YYYY-MM" strings; these helpers never go through time zones.

export function todayIso(): string {
  const d = new Date();
  return `${String(d.getFullYear())}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const currentMonth = (): string => todayIso().slice(0, 7);

export function shiftMonth(month: string, by: number): string {
  const [y = 0, m = 0] = month.split("-").map(Number);
  const index = y * 12 + (m - 1) + by;
  return `${String(Math.floor(index / 12))}-${String((index % 12) + 1).padStart(2, "0")}`;
}

export function daysInMonth(month: string): number {
  const [y = 0, m = 0] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** 0 = Sunday. */
export function firstWeekday(month: string): number {
  const [y = 0, m = 0] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function monthLabel(month: string, short = false): string {
  const [y = "", m = "1"] = month.split("-");
  const name = MONTHS[Number(m) - 1] ?? "";
  return short ? name.slice(0, 3) : `${name} ${y}`;
}

/** "2026-10-05" -> "Oct 5". */
export function dayLabel(date: string): string {
  const [, m = "1", d = "1"] = date.split("-");
  return `${monthLabel(`2000-${m}`, true)} ${String(Number(d))}`;
}
