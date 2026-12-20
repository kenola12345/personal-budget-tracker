// Dates are plain "YYYY-MM-DD" / "YYYY-MM" strings everywhere (no time zones in the data).
// "Today" is the day in Japan, so the app doesn't flip to tomorrow at 3pm for a user in Tokyo.

export function todayJst(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo" }).format(new Date());
}

export const toDate = (value: string): Date => new Date(`${value}T00:00:00.000Z`);
export const fromDate = (value: Date): string => value.toISOString().slice(0, 10);

export function monthRange(month: string): { from: string; to: string } {
  const [y = 0, m = 0] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

/** The month `back` months before `month` (negative = later). */
export function shiftMonth(month: string, back: number): string {
  const [y = 0, m = 0] = month.split("-").map(Number);
  const index = y * 12 + (m - 1) - back;
  return `${String(Math.floor(index / 12))}-${String((index % 12) + 1).padStart(2, "0")}`;
}
