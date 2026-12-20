import { categoryOf, type DaySummary, type Overview } from "@template/shared";
import { useState } from "react";

import { dayLabel, daysInMonth, firstWeekday } from "@/lib/dates";
import { compactYen, formatYen } from "@/lib/money";

import { DayDialog } from "./day-dialog";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

/** The habit: look at this every day. Each day shows what it was spent on and the net amount. */
export function SpendingCalendar({ overview }: { overview: Overview }) {
  const { month, today } = overview;
  const [open, setOpen] = useState<string | null>(null);
  const byDate = new Map<string, DaySummary>(overview.days.map((d) => [d.date, d]));
  const blanks = firstWeekday(month);
  const count = daysInMonth(month);

  return (
    <section aria-label="Spending calendar" className="card p-4">
      <div
        className="mb-2 grid grid-cols-7 gap-1 text-center text-xs text-muted"
        aria-hidden="true"
      >
        {WEEKDAYS.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`blank-${String(i)}`} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const day = i + 1;
          const date = `${month}-${String(day).padStart(2, "0")}`;
          const info = byDate.get(date);
          // A pay day shows what came in; any other day shows what was spent (both are in the dialog).
          const shown = info ? (info.income > 0 ? info.income : -info.spent) : 0;
          const future = date > today;
          const label = info
            ? `${dayLabel(date)}: spent ${formatYen(info.spent)}${info.income ? `, came in ${formatYen(info.income)}` : ""}`
            : `${dayLabel(date)}: nothing recorded`;
          return (
            <button
              key={date}
              type="button"
              aria-label={label}
              onClick={() => {
                setOpen(date);
              }}
              className={`flex min-h-16 min-w-0 flex-col items-start justify-between rounded-xl border border-line px-0.5 py-1 text-left sm:min-h-24 sm:p-2 ${
                future ? "future-day" : "bg-surface"
              } ${date === today ? "ring-2 ring-brand-600" : ""}`}
            >
              <span className={`text-[0.7rem] ${date === today ? "font-bold" : "text-muted"}`}>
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
                {shown !== 0 ? `${shown > 0 ? "+" : "-"}${compactYen(shown)}` : ""}
              </span>
            </button>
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
