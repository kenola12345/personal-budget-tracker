import type { CurrencyCode, MonthForecast } from "@template/shared";

import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { formatMoney } from "@/lib/money";

import { useForecast } from "../api/report-queries";

type Row = { name: string; date: string; amount: number };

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
              {r.name} <span className="text-xs text-muted">{r.date.slice(5)}</span>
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

/** The headline number: what is left to spend this month after what is still coming in and going out. */
export function ForecastSummary({ data }: { data: MonthForecast }) {
  const short = data.projectedEnd < 0;
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <p className="text-xs text-muted">{short ? "Short by" : "Left to spend this month"}</p>
      <p className={`text-3xl font-bold tabular-nums ${short ? "text-expense" : "text-income"}`}>
        {formatMoney(Math.abs(data.projectedEnd), data.currency)}
      </p>
      <p className="text-xs text-muted">
        {short
          ? "Your bills and rent are more than what you have and what is coming in"
          : `about ${formatMoney(data.perDay, data.currency)} a day for ${String(data.daysLeft)} ${data.daysLeft === 1 ? "day" : "days"}`}
      </p>
    </div>
  );
}

/** Full breakdown for the History page: cash now, income and payments still to come. */
export function ForecastCard({ currency }: { currency: CurrencyCode }) {
  const { data, isPending, isError } = useForecast(currency);
  if (isPending) return <Spinner />;
  if (isError) return <ErrorMessage message="Could not load the forecast" />;
  return (
    <section aria-label="Month forecast" className="bubble flex flex-col gap-4 p-6">
      <ForecastSummary data={data} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-3">
          <div className="flex justify-between text-sm">
            <span>Money you have now</span>
            <span className="tabular-nums">{formatMoney(data.cashNow, currency)}</span>
          </div>
          <Group title="Still to come in" rows={data.upcomingIncome} sign="+" currency={currency} />
        </div>
        <div className="flex flex-col gap-3">
          <Group
            title="Rent & fixed payments due"
            rows={data.upcomingFixed}
            sign="−"
            currency={currency}
          />
          <Group
            title="Card bills leaving your bank"
            rows={data.upcomingBills}
            sign="−"
            currency={currency}
          />
          {data.upcomingFixed.length === 0 && data.upcomingBills.length === 0 && (
            <p className="text-sm text-muted">Nothing else is due this month.</p>
          )}
        </div>
      </div>
      <p className="text-xs text-muted">
        Spent so far this month: {formatMoney(data.spentSoFar, currency)}. Payments dated today are
        assumed to be in your balance already.
      </p>
    </section>
  );
}
