import { categoryOf, type DaySummary, type Expense, type Overview } from "@template/shared";
import { Fragment, useState } from "react";

import { dayLabel, daysInMonth, firstWeekday } from "@/lib/dates";
import { compactCurrency, formatYen } from "@/lib/money";

import { useExpenses } from "../api/finance-queries";
import { DayDialog } from "./day-dialog";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const GRID =
  "grid grid-cols-[repeat(7,minmax(0,1fr))_3.25rem] gap-1 sm:grid-cols-[repeat(7,minmax(0,1fr))_5rem] sm:gap-1.5";

/** Darker purple for a heavier spending day (0 to 28 percent of the spend colour). */
function heat(spent: number, max: number): string | undefined {
  if (spent <= 0 || max <= 0) return undefined;
  const pct = Math.round(6 + (spent / max) * 22);
  return `color-mix(in srgb, var(--color-spend) ${String(pct)}%, white)`;
}

/** A small chat-bubble preview of one day, shown on hover (mouse devices only). */
function DayPreview({
  date,
  info,
  expenses,
  column,
}: {
  date: string;
  info: DaySummary;
  expenses: Expense[];
  column: number;
}) {
  const shown = expenses.slice(0, 4);
  const more = expenses.length - shown.length;
  // Cells at the edges anchor the bubble to their side so it never leaves the card.
  const side = column <= 1 ? "left-0" : column >= 5 ? "right-0" : "left-1/2 -translate-x-1/2";
  const arrow = column <= 1 ? "left-5" : column >= 5 ? "right-5" : "left-1/2 -translate-x-1/2";
  return (
    <div
      role="presentation"
      aria-hidden="true"
      className={`pointer-events-none absolute bottom-full z-30 mb-2 hidden w-60 rounded-xl bg-ink p-3 text-left text-white shadow-lg group-hover:block group-has-[:focus-visible]:block ${side}`}
    >
      <p className="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold">{dayLabel(date)}</span>
        <span className="font-bold tabular-nums">-{formatYen(info.spent)}</span>
      </p>
      <ul className="space-y-1">
        {shown.map((e) => (
          <li key={e.id} className="flex items-center gap-2 text-xs">
            <span>{categoryOf(e.category).emoji}</span>
            <span className="min-w-0 flex-1 truncate">{e.merchant}</span>
            <span className="text-white/80 tabular-nums">{formatYen(e.amount)}</span>
          </li>
        ))}
      </ul>
      {more > 0 && <p className="mt-1 text-[0.7rem] text-white/60">+{more} more</p>}
      {info.income > 0 && (
        <p className="mt-1.5 text-xs font-semibold text-green-300">
          Came in +{formatYen(info.income)}
        </p>
      )}
      <span
        className={`absolute top-full -mt-1.5 size-3 rotate-45 bg-ink ${arrow}`}
        aria-hidden="true"
      />
    </div>
  );
}

/** The habit: look at this every day. Each day shows what it was spent on and the net amount. */
export function SpendingCalendar({ overview }: { overview: Overview }) {
  const { month, today } = overview;
  const [open, setOpen] = useState<string | null>(null);
  const byDate = new Map<string, DaySummary>(overview.days.map((d) => [d.date, d]));
  const blanks = firstWeekday(month);
  const count = daysInMonth(month);
  const weeks = Math.ceil((blanks + count) / 7);
  const expenses = useExpenses(month);
  const byDay = new Map<string, Expense[]>();
  for (const e of expenses.data ?? []) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
  const maxSpent = Math.max(0, ...overview.days.map((d) => d.spent));
  const weekSpent = (week: number): number => {
    let total = 0;
    for (let slot = week * 7; slot < week * 7 + 7; slot += 1) {
      const day = slot - blanks + 1;
      if (day < 1 || day > count) continue;
      total += byDate.get(`${month}-${String(day).padStart(2, "0")}`)?.spent ?? 0;
    }
    return total;
  };

  return (
    <section aria-label="Spending calendar" className="card p-3 sm:p-5">
      <div
        className={`${GRID} mb-2 text-center text-[0.65rem] font-medium tracking-wider text-muted uppercase`}
        aria-hidden="true"
      >
        {WEEKDAYS.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
        <span>Week</span>
      </div>
      <div className={GRID}>
        {Array.from({ length: weeks * 7 }, (_, slot) => {
          const day = slot - blanks + 1;
          const week = Math.floor(slot / 7);
          const spent = weekSpent(week);
          const weekTotal =
            slot % 7 === 6 ? (
              <span
                key={`week-${String(week)}`}
                aria-label={`Week ${String(week + 1)}: spent ${formatYen(spent)}`}
                className="flex flex-col items-center justify-center rounded-lg bg-page px-0.5 text-center sm:rounded-xl"
              >
                <span className="text-[0.6rem] font-medium text-muted">W{week + 1}</span>
                <span
                  className={`text-[0.6rem] font-semibold tabular-nums sm:text-sm ${
                    spent > 0 ? "text-ink" : "text-faint"
                  }`}
                >
                  {spent > 0 ? `-${compactCurrency(spent)}` : "–"}
                </span>
              </span>
            ) : null;
          if (day < 1 || day > count) {
            return (
              <Fragment key={`blank-${String(slot)}`}>
                <span />
                {weekTotal}
              </Fragment>
            );
          }
          const date = `${month}-${String(day).padStart(2, "0")}`;
          const info = byDate.get(date);
          // A pay day shows what came in; any other day shows what was spent (both are in the dialog).
          const shown = info ? (info.income > 0 ? info.income : -info.spent) : 0;
          const future = date > today;
          const isToday = date === today;
          const tint = info && info.income > 0 ? undefined : heat(info?.spent ?? 0, maxSpent);
          const label = info
            ? `${dayLabel(date)}: spent ${formatYen(info.spent)}${info.income ? `, came in ${formatYen(info.income)}` : ""}`
            : `${dayLabel(date)}: nothing recorded`;
          return (
            <Fragment key={date}>
              <div className="group relative">
                <button
                  type="button"
                  aria-label={label}
                  onClick={() => {
                    setOpen(date);
                  }}
                  style={tint ? { backgroundColor: tint } : undefined}
                  className={`press flex aspect-square w-full min-w-0 flex-col items-start justify-between overflow-hidden rounded-[0.625rem] border px-1 py-1 text-left hover:border-brand-500/60 focus-visible:z-10 sm:p-2 ${
                    future
                      ? "future-day border-line"
                      : info && info.income > 0
                        ? "border-income/25 bg-brand-50"
                        : tint
                          ? "border-transparent"
                          : "border-line bg-surface"
                  } ${isToday ? "ring-2 ring-brand-600 ring-offset-1" : ""}`}
                >
                  <span
                    className={`text-[0.7rem] ${
                      isToday
                        ? "rounded-full bg-brand-600 px-1.5 font-semibold text-white"
                        : "font-medium text-muted"
                    }`}
                  >
                    {day}
                  </span>
                  <span className="flex min-h-4 gap-0.5 text-sm leading-none" aria-hidden="true">
                    {info?.categories.map((c) => (
                      <span key={c}>{categoryOf(c).emoji}</span>
                    ))}
                  </span>
                  <span
                    className={`w-full overflow-hidden text-center text-[0.65rem] font-semibold tracking-tight tabular-nums sm:text-xs ${
                      shown > 0 ? "text-income" : "text-spend"
                    }`}
                    aria-hidden="true"
                  >
                    {shown !== 0 ? `${shown > 0 ? "+" : "-"}${compactCurrency(shown)}` : ""}
                  </span>
                </button>
                {info && (info.spent > 0 || info.income > 0) && (
                  <DayPreview
                    date={date}
                    info={info}
                    expenses={[...(byDay.get(date) ?? [])].sort((a, b) => b.amount - a.amount)}
                    column={slot % 7}
                  />
                )}
              </div>
              {weekTotal}
            </Fragment>
          );
        })}
      </div>
      {open && (
        <DayDialog
          date={open}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
    </section>
  );
}
