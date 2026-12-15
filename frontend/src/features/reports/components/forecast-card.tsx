import type { CurrencyCode, MonthForecast } from "@template/shared";
import { useState } from "react";

import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { formatMoney, parseAmount, toInputAmount } from "@/lib/money";

import { useForecast } from "../api/report-queries";

type Row = { name: string; date: string; amount: number; received?: boolean };

const GOAL_KEY = "savings-goal";

/** The savings goal is a personal preference, kept in this browser and shared by the card and the widget. */
export function readGoal(currency: CurrencyCode): number {
  const raw = window.localStorage.getItem(`${GOAL_KEY}-${currency}`);
  const n = raw === null ? 0 : Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : 0;
}
function writeGoal(currency: CurrencyCode, value: number) {
  window.localStorage.setItem(`${GOAL_KEY}-${currency}`, String(value));
}

function Group({
  title,
  rows,
  sign,
  currency,
}: {
  title: string;
  rows: Row[];
  sign: "+" | "−";
  currency: CurrencyCode;
}) {
  if (rows.length === 0) return null;
  return (
    <div>
      <p className="text-xs font-semibold text-muted">{title}</p>
      <ul className="mt-1 flex flex-col gap-0.5 text-sm">
        {rows.map((r, i) => (
          <li key={`${r.name}-${r.date}-${String(i)}`} className="flex justify-between gap-3">
            <span className="min-w-0 truncate">
              {r.name}{" "}
              <span className="text-xs text-muted">
                {r.date.slice(5)}
                {r.received === false && " · not yet"}
              </span>
            </span>
            <span className={`tabular-nums ${sign === "+" ? "text-income" : "text-fixed"}`}>
              {sign}
              {formatMoney(r.amount, currency)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The headline: how much of this month's income is still free to spend while keeping your savings goal. */
export function ForecastSummary({ data }: { data: MonthForecast }) {
  const over = data.remaining < 0;
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <p className="text-xs text-muted">{over ? "Over budget by" : "Left to spend this month"}</p>
      <p className={`text-3xl font-bold tabular-nums ${over ? "text-expense" : "text-income"}`}>
        {formatMoney(Math.abs(data.remaining), data.currency)}
      </p>
      <p className="text-xs text-muted">
        {over
          ? `Your goal of saving ${formatMoney(data.savingsGoal, data.currency)} is at risk`
          : `about ${formatMoney(data.perDay, data.currency)} a day for ${String(data.daysLeft)} ${data.daysLeft === 1 ? "day" : "days"}`}
      </p>
    </div>
  );
}

/** Full plan for the month on the History page, with the savings goal you can change. */
export function ForecastCard({ currency }: { currency: CurrencyCode }) {
  const [goal, setGoal] = useState(() => readGoal(currency));
  const [text, setText] = useState(() => toInputAmount(readGoal(currency), currency));
  const { data, isPending, isError } = useForecast(currency, goal);

  function commit(value: string) {
    const parsed = parseAmount(value, currency);
    if (parsed === null || parsed < 0) return;
    writeGoal(currency, parsed);
    setGoal(parsed);
  }

  if (isPending) return <Spinner />;
  if (isError) return <ErrorMessage message="Could not load the forecast" />;
  return (
    <section aria-label="Month forecast" className="bubble flex flex-col gap-4 p-6">
      <ForecastSummary data={data} />
      <label className="mx-auto flex items-center gap-2 text-sm">
        I want to save
        <input
          inputMode="decimal"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
          }}
          onBlur={() => {
            commit(text);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit(text);
          }}
          aria-label="Savings goal"
          className="w-32 rounded-full border border-line bg-white/80 px-3 py-1.5 text-right tabular-nums"
        />
        <span className="text-muted">{currency} this month</span>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-3">
          <Group title="Income this month" rows={data.income} sign="+" currency={currency} />
          <div className="flex justify-between text-sm font-semibold">
            <span>Total income</span>
            <span className="tabular-nums">{formatMoney(data.incomeTotal, currency)}</span>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <Group title="Rent & fixed payments" rows={data.fixed} sign="−" currency={currency} />
          <Group
            title="Card bills leaving your bank"
            rows={data.bills}
            sign="−"
            currency={currency}
          />
          {data.savingsGoal > 0 && (
            <div className="flex justify-between text-sm">
              <span>Savings goal</span>
              <span className="text-fixed tabular-nums">
                −{formatMoney(data.savingsGoal, currency)}
              </span>
            </div>
          )}
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-2 text-center text-sm">
        <div className="rounded-2xl bg-white/60 p-3">
          <dt className="text-xs text-muted">Budget to spend</dt>
          <dd className="font-semibold tabular-nums">{formatMoney(data.budget, currency)}</dd>
        </div>
        <div className="rounded-2xl bg-white/60 p-3">
          <dt className="text-xs text-muted">Spent so far</dt>
          <dd className="font-semibold text-expense tabular-nums">
            {formatMoney(data.spentSoFar, currency)}
          </dd>
        </div>
        <div className="rounded-2xl bg-white/60 p-3">
          <dt className="text-xs text-muted">You would save</dt>
          <dd className="font-semibold text-savings tabular-nums">
            {formatMoney(data.projectedSavings, currency)}
          </dd>
        </div>
      </dl>
      <p className="text-xs text-muted">
        Built from this month&apos;s income, not your balance. Spending counts when you pay with
        cash, bank or e-money; card purchases show up through the card bill.
      </p>
    </section>
  );
}
