import type { Overview } from "@template/shared";

import { formatYen } from "@/lib/money";

function Tile({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 p-3 sm:p-4">
      <span className="eyebrow">{label}</span>
      <span
        className={`truncate text-[0.95rem] font-semibold tracking-tight tabular-nums sm:text-xl ${tone}`}
      >
        {value}
      </span>
    </div>
  );
}

/** Came in, spent, and what was left (negative when you spent more than you earned). */
export function MonthSummary({ overview }: { overview: Overview }) {
  const { income, spent, saved } = overview;
  return (
    <section
      aria-label="This month"
      className="card grid grid-cols-3 divide-x divide-line overflow-hidden"
    >
      <Tile label="Came in" value={formatYen(income)} tone="text-income" />
      <Tile label="Spent" value={formatYen(spent)} tone="text-spend" />
      <Tile
        label={saved >= 0 ? "Saved" : "Overspent"}
        value={formatYen(Math.abs(saved))}
        tone={saved >= 0 ? "text-income" : "text-danger"}
      />
    </section>
  );
}
