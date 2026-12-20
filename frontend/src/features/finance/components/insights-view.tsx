import { categoryOf, type Overview } from "@template/shared";

import { dayLabel, monthLabel } from "@/lib/dates";
import { formatYen } from "@/lib/money";

import { CategoryBars } from "./habit-list";

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title} className="card flex flex-col gap-4 p-5 md:p-6">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** Where the money went and which habits are costing the most. */
export function InsightsView({ overview }: { overview: Overview }) {
  const { spent, habits, byCategory, topMerchants, weekdays, months, littleBuys, biggestDay } =
    overview;
  if (spent === 0) {
    return (
      <p className="card border-dashed p-8 text-center text-sm text-muted">
        No spending in {monthLabel(overview.month)} yet. Paste a statement or add something and your
        habits show up here.
      </p>
    );
  }
  const habitTotal = habits.reduce((sum, h) => sum + h.amount, 0);
  const worst = habits.find((h) => h.amount > 0);
  const maxWeekday = Math.max(1, ...weekdays);
  const maxMonth = Math.max(1, ...months.flatMap((m) => [m.income, m.spent]));

  return (
    <div className="flex flex-col gap-4">
      <Section title="Habits to watch" hint="Small and easy to forget, but they add up.">
        {habitTotal > 0 ? (
          <>
            <p className="text-sm">
              <span className="num font-medium text-warn">{formatYen(habitTotal)}</span> went on
              delivery, convenience stores, cafés and eating out (
              {String(Math.round((habitTotal / spent) * 100))}% of everything).
              {worst && (
                <>
                  {" "}
                  The biggest is {categoryOf(worst.category).emoji}{" "}
                  {categoryOf(worst.category).label}.
                </>
              )}
            </p>
            <CategoryBars items={habits} tone="bg-warn" />
          </>
        ) : (
          <p className="text-sm text-income">None this month. Nice.</p>
        )}
        {littleBuys.count > 0 && (
          <p className="row p-3 text-sm">
            🪙 {littleBuys.count} small {littleBuys.count === 1 ? "purchase" : "purchases"} under
            ¥1,000 added up to <span className="font-semibold">{formatYen(littleBuys.amount)}</span>
            .
          </p>
        )}
      </Section>

      <Section title="Where it went">
        <CategoryBars items={byCategory} total={spent} />
      </Section>

      <Section title="Biggest places">
        <ul className="flex flex-col gap-2">
          {topMerchants.map((m) => (
            <li key={m.merchant} className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate">
                {m.merchant}
                <span className="text-xs text-muted"> · {m.count}×</span>
              </span>
              <span className="num text-[0.8125rem] font-medium">{formatYen(m.amount)}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title="Which days"
        hint={
          biggestDay
            ? `Biggest day: ${dayLabel(biggestDay.date)}, ${formatYen(biggestDay.amount)}`
            : undefined
        }
      >
        <ul className="flex items-end gap-2" aria-label="Spent per weekday">
          {weekdays.map((amount, i) => (
            <li key={WEEKDAY_NAMES[i]} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex h-24 w-full items-end">
                <div
                  className="bar-y w-full rounded-t-md bg-spend"
                  style={{ height: `${String(Math.max(2, (amount / maxWeekday) * 100))}%` }}
                  title={formatYen(amount)}
                />
              </div>
              <span className="text-xs text-muted">{WEEKDAY_NAMES[i]}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Last 6 months" hint="Came in (green) and spent (coral).">
        <ul className="flex items-end gap-2" aria-label="Months">
          {months.map((m) => (
            <li key={m.month} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex h-28 w-full items-end gap-0.5">
                <div
                  className="bar-y w-1/2 rounded-t-md bg-income"
                  style={{ height: `${String(Math.max(2, (m.income / maxMonth) * 100))}%` }}
                  title={`Came in ${formatYen(m.income)}`}
                />
                <div
                  className="bar-y w-1/2 rounded-t-md bg-spend"
                  style={{ height: `${String(Math.max(2, (m.spent / maxMonth) * 100))}%` }}
                  title={`Spent ${formatYen(m.spent)}`}
                />
              </div>
              <span className="text-xs text-muted">{monthLabel(m.month, true)}</span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
