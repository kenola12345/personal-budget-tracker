import type { Category, CurrencyCode, WidgetSize } from "@template/shared";

import { Bars } from "@/components/charts/bars";
import { Donut } from "@/components/charts/donut";
import { LineChart } from "@/components/charts/line-chart";
import { WidgetMessage } from "@/components/ui/widget-message";
import { formatMoney } from "@/lib/money";

import { useForecast, useHistory, useMonthlyReport, useTrendReport } from "../api/report-queries";
import { ForecastSummary, readGoal } from "./forecast-card";

const FALLBACK_COLOR = "#94A3B8";

/** Where this month's money went: top category when small, a donut with a legend when bigger. */
export function SpendingByCategoryWidget({
  size,
  currency,
  categories,
}: {
  size: WidgetSize;
  currency: CurrencyCode;
  categories: Category[];
}) {
  const { data, isPending, isError } = useMonthlyReport(currency);
  if (isPending) return <WidgetMessage kind="loading">Loading…</WidgetMessage>;
  if (isError) return <WidgetMessage kind="error">Could not load spending</WidgetMessage>;
  if (data.expenses === 0)
    return <WidgetMessage kind="empty">No spending this month</WidgetMessage>;

  const name = (id: string | null) => categories.find((c) => c.id === id)?.name ?? "Uncategorised";
  const color = (id: string | null) => categories.find((c) => c.id === id)?.color ?? FALLBACK_COLOR;
  const top = data.byCategory[0];

  if (size === "small") {
    return (
      <div className="flex flex-col gap-1">
        <p className="truncate text-sm">{name(top?.categoryId ?? null)}</p>
        <p className="text-xl font-bold text-expense tabular-nums">
          {formatMoney(top?.amount ?? 0, currency)}
        </p>
        <p className="text-xs text-muted">of {formatMoney(data.expenses, currency)} spent</p>
      </div>
    );
  }
  const shown = size === "medium" ? data.byCategory.slice(0, 4) : data.byCategory;
  return (
    <div className="flex items-center gap-4">
      <Donut
        label="Spending by category"
        slices={data.byCategory.map((c) => ({
          key: c.categoryId ?? "none",
          value: c.amount,
          color: color(c.categoryId),
        }))}
      />
      <ul className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
        {shown.map((c) => (
          <li key={c.categoryId ?? "none"} className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: color(c.categoryId) }}
              />
              <span className="truncate">{name(c.categoryId)}</span>
            </span>
            <span className="tabular-nums">{formatMoney(c.amount, currency)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Net this month when small; income and expense bars for the last 6 months when bigger. */
export function IncomeVsExpensesWidget({
  size,
  currency,
}: {
  size: WidgetSize;
  currency: CurrencyCode;
}) {
  const { data, isPending, isError } = useTrendReport(currency, 6);
  if (isPending) return <WidgetMessage kind="loading">Loading…</WidgetMessage>;
  if (isError) return <WidgetMessage kind="error">Could not load the report</WidgetMessage>;
  const current = data.points[data.points.length - 1];
  if (!current) return <WidgetMessage kind="empty">No data yet</WidgetMessage>;
  const net = current.income - current.expenses;

  const summary = (
    <div>
      <p
        className={`${size === "small" ? "text-xl" : "text-2xl"} font-bold tabular-nums ${net >= 0 ? "text-income" : "text-expense"}`}
      >
        {net > 0 ? "+" : ""}
        {formatMoney(net, currency)}
      </p>
      <p className="text-xs text-muted">
        In {formatMoney(current.income, currency)} · Out {formatMoney(current.expenses, currency)}
      </p>
    </div>
  );
  if (size === "small") return summary;
  return (
    <div className="flex h-full flex-col gap-1">
      {summary}
      <div className="min-h-0 flex-1">
        <Bars
          label="Income and expenses, last 6 months"
          aClass="text-income"
          bClass="text-expense"
          groups={data.points.map((p) => ({ label: p.month.slice(5), a: p.income, b: p.expenses }))}
        />
      </div>
    </div>
  );
}

export type TrendMetric = "spending" | "owed" | "networth";

/** Month-by-month line of spending, card bills or net worth. The home screen's history at a glance. */
export function HistoryTrendWidget({
  size,
  currency,
  metric,
}: {
  size: WidgetSize;
  currency: CurrencyCode;
  metric: TrendMetric;
}) {
  const months = size === "small" ? 6 : 12;
  const { data, isPending, isError } = useHistory(currency, months);
  if (isPending) return <WidgetMessage kind="loading">Loading…</WidgetMessage>;
  if (isError) return <WidgetMessage kind="error">Could not load history</WidgetMessage>;

  const pick = (m: (typeof data.months)[number]): number | null =>
    metric === "owed" ? m.billed : metric === "networth" ? m.netWorth : m.expenses;
  const points = data.months.map((m) => ({
    label: m.month.slice(5).replace(/^0/, ""),
    value: pick(m),
  }));
  const latest = points[points.length - 1]?.value ?? null;
  if (points.every((p) => p.value === null || p.value === 0)) {
    return <WidgetMessage kind="empty">No history yet</WidgetMessage>;
  }
  const color =
    metric === "owed" ? "text-owed" : metric === "networth" ? "text-savings" : "text-expense";
  const name =
    metric === "owed" ? "Billed to cards" : metric === "networth" ? "Net worth" : "Spent";

  return (
    <div className="flex h-full flex-col gap-1">
      <p className={`${size === "small" ? "text-xl" : "text-2xl"} font-bold tabular-nums ${color}`}>
        {latest === null ? "—" : formatMoney(latest, currency)}
        <span className="ml-2 text-xs font-medium text-muted">{name} this month</span>
      </p>
      <div className="min-h-0 flex-1">
        <LineChart
          label={`${name} by month`}
          className={color}
          axes={size !== "small"}
          format={(v) => formatMoney(v, currency)}
          points={points}
        />
      </div>
    </div>
  );
}

/** The most important number of the month: what you can still spend after rent, bills and income. */
export function MonthForecastWidget({
  size,
  currency,
}: {
  size: WidgetSize;
  currency: CurrencyCode;
}) {
  const { data, isPending, isError } = useForecast(currency, readGoal(currency));
  if (isPending) return <WidgetMessage kind="loading">Loading…</WidgetMessage>;
  if (isError) return <WidgetMessage kind="error">Could not load the forecast</WidgetMessage>;
  const rows: [string, number, string][] = [
    ["Income this month", data.incomeTotal, "+"],
    ["Rent & fixed", data.fixedTotal, "−"],
    ["Card bills", data.billsTotal, "−"],
    ["Savings goal", data.savingsGoal, "−"],
    ["Spent so far", data.spentSoFar, "−"],
  ];
  return (
    <div className="flex flex-col gap-3">
      <ForecastSummary data={data} />
      {size !== "small" && (
        <ul className="flex flex-col gap-1 text-sm">
          {rows.map(([label, amount, sign]) => (
            <li key={label} className="flex justify-between gap-2">
              <span className="text-muted">{label}</span>
              <span className="tabular-nums">
                {sign}
                {formatMoney(amount, currency)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {size !== "small" && data.savingsGoal === 0 && (
        <p className="text-xs text-muted">Set how much you want to save on the History page.</p>
      )}
    </div>
  );
}
