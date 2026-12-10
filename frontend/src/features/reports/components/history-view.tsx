import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Chip from "@mui/material/Chip";
import Collapse from "@mui/material/Collapse";
import LinearProgress from "@mui/material/LinearProgress";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import type { Category, CurrencyCode, HistoryMonth, Transaction } from "@template/shared";
import { type ReactNode, type SubmitEvent, useState } from "react";

import { CategoryOptions } from "@/components/category-options";
import { LineChart } from "@/components/charts/line-chart";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { ErrorMessage } from "@/components/ui/error-message";
import { FormField } from "@/components/ui/form-field";
import { Spinner } from "@/components/ui/spinner";
import { formString } from "@/lib/form";
import { formatMoney, parseAmount, toInputAmount } from "@/lib/money";

import {
  useHistory,
  useMonthTransactionEdit,
  useMonthTransactions,
  useNetWorthEdit,
} from "../api/report-queries";

export type Metric = "spending" | "owed" | "networth" | "saved";

const METRIC_LABEL: Record<Metric, string> = {
  spending: "Spent",
  owed: "Billed to cards",
  networth: "Net worth",
  saved: "Saved",
};
const METRIC_COLOR: Record<Metric, string> = {
  spending: "text-expense",
  owed: "text-owed",
  networth: "text-savings",
  saved: "text-income",
};
/** Saved turns red when you spent more than came in. */
const colorOf = (metric: Metric, value: number | null): string =>
  metric === "saved" && (value ?? 0) < 0 ? "text-expense" : METRIC_COLOR[metric];
const FALLBACK_COLOR = "#94A3B8";
const FLOAT_DELAYS = ["0s", "-2s", "-4s", "-1s", "-3s"];

type Props = {
  currency: CurrencyCode;
  categories: Category[];
  initialMetric?: Metric;
  /** Top-level category id to start on ("none" = uncategorised), from a widget link. */
  initialCategory?: string | null;
  /** Rendered above the months: the "add a past month" control, owned by the page. */
  addSlot?: ReactNode;
};

function valueOf(m: HistoryMonth, metric: Metric, category: string | null): number | null {
  if (metric === "owed") return m.billed;
  if (metric === "networth") return m.netWorth;
  if (metric === "saved") return m.saved;
  if (category === null) return m.expenses;
  return m.byCategory.find((c) => (c.categoryId ?? "none") === category)?.amount ?? 0;
}

const monthLabel = (month: string): string =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString(undefined, {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

/** Net worth at the end of the month: typed in, or worked out from the next month's number. Editable. */
function NetWorthTile({ month, currency }: { month: HistoryMonth; currency: CurrencyCode }) {
  const { set, clear } = useNetWorthEdit(currency);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = parseAmount(formString(new FormData(event.currentTarget), "amount"), currency);
    if (amount === null) {
      setError(`Enter a valid amount in ${currency}`);
      return;
    }
    set.mutate(
      { month: month.month, amount },
      {
        onSuccess: () => {
          setEditing(false);
          setError(null);
        },
      },
    );
  }

  return (
    <div className="col-span-2 rounded-2xl bg-white/60 p-3 sm:col-span-3 lg:col-span-1">
      <dt className="text-xs text-muted">
        Net worth
        {month.netWorthSource && (
          <span className="ml-1">
            ({month.netWorthEdited ? "set by you" : month.netWorthSource})
          </span>
        )}
      </dt>
      <dd className="font-semibold text-savings tabular-nums">
        {month.netWorth === null ? "—" : formatMoney(month.netWorth, currency)}
      </dd>
      {editing ? (
        <form onSubmit={submit} noValidate className="mt-2 flex flex-col gap-2">
          <FormField
            id={`nw-${month.month}`}
            name="amount"
            inputMode="decimal"
            label={`Net worth (${currency})`}
            defaultValue={month.netWorth === null ? "" : toInputAmount(month.netWorth, currency)}
            error={error ?? undefined}
          />
          <div className="flex gap-2">
            <Button type="submit" disabled={set.isPending}>
              Save
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setEditing(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="mt-1 flex gap-3 text-xs">
          <button
            type="button"
            className="font-medium text-brand-700"
            onClick={() => {
              setEditing(true);
            }}
          >
            Edit
          </button>
          {month.netWorthEdited && (
            <button
              type="button"
              className="text-muted"
              onClick={() => {
                clear.mutate(month.month);
              }}
            >
              Use estimate
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** One month of one bubble: tap to open the whole month (in, out, billed, net worth, categories). */
function MonthBubble({
  month,
  value,
  metric,
  size,
  index,
  currency,
  categories,
}: {
  month: HistoryMonth;
  value: number | null;
  metric: Metric;
  size: number;
  index: number;
  currency: CurrencyCode;
  categories: Category[];
}) {
  const [open, setOpen] = useState(false);
  const find = (id: string | null) => categories.find((c) => c.id === id);
  const empty = value === null || value === 0;
  return (
    <article
      aria-label={`${monthLabel(month.month)} history`}
      className={`bubble motion-safe:animate-float ${open ? "" : "bubble-round"} ${empty ? "opacity-70" : ""}`}
      style={{
        width: open ? "100%" : `${String(size)}rem`,
        transition: "width 0.4s ease",
        animationDelay: FLOAT_DELAYS[index % FLOAT_DELAYS.length] ?? "0s",
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
        className={`flex size-full flex-col items-center justify-center gap-0.5 p-6 text-center ${
          open ? "rounded-[2.5rem]" : "rounded-full"
        }`}
      >
        <span className="text-sm font-medium">{monthLabel(month.month)}</span>
        <span className={`text-xl font-bold tabular-nums ${colorOf(metric, value)}`}>
          {value === null ? "—" : formatMoney(value, currency)}
        </span>
        <span className="text-xs text-muted">
          {month.from.slice(5)} → {month.to.slice(5)}
        </span>
      </button>
      <Collapse in={open} unmountOnExit>
        <div className="flex flex-col gap-3 px-6 pb-6">
          <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3 lg:grid-cols-5">
            {(
              [
                [
                  "Came in",
                  formatMoney(month.income, currency),
                  "text-income",
                  month.scheduledIncome > 0
                    ? `incl. ${formatMoney(month.scheduledIncome, currency)} recurring`
                    : null,
                ],
                [
                  "Spent",
                  formatMoney(month.expenses, currency),
                  "text-expense",
                  month.scheduledFixed > 0
                    ? `incl. ${formatMoney(month.scheduledFixed, currency)} recurring`
                    : null,
                ],
                ["Billed to cards", formatMoney(month.billed, currency), "text-owed", null],
                [
                  "Saved",
                  formatMoney(month.saved, currency),
                  month.saved < 0 ? "text-expense" : "text-income",
                  "came in − spent",
                ],
              ] as const
            ).map(([label, text, color, note]) => (
              <div key={label} className="rounded-2xl bg-white/60 p-3">
                <dt className="text-xs text-muted">{label}</dt>
                <dd className={`font-semibold tabular-nums ${color}`}>{text}</dd>
                {note && <p className="text-xs text-muted">{note}</p>}
              </div>
            ))}
            <NetWorthTile month={month} currency={currency} />
          </dl>
          {/* Scheduled salary / rent / fees of that month, with the date each one fell on. */}
          {month.scheduled.length > 0 && (
            <Accordion
              disableGutters
              elevation={0}
              sx={{
                bgcolor: "rgb(255 255 255 / 0.6)",
                borderRadius: "1rem !important",
                "&::before": { display: "none" },
              }}
            >
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                Income &amp; fixed costs ({formatMoney(month.scheduledIncome, currency)} in,{" "}
                {formatMoney(month.scheduledFixed, currency)} out)
              </AccordionSummary>
              <AccordionDetails>
                <ul className="flex flex-col gap-1 text-sm">
                  {month.scheduled.map((p) => (
                    <li key={`${p.id}-${p.date}`} className="flex justify-between gap-2">
                      <span>
                        {p.date.slice(5)} · {p.name}
                        {p.adjusted && <span className="ml-1 text-xs text-muted">(adjusted)</span>}
                      </span>
                      <span
                        className={`tabular-nums ${p.direction === "IN" ? "text-income" : "text-fixed"}`}
                      >
                        {p.direction === "IN" ? "+" : "−"}
                        {formatMoney(p.amount, currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              </AccordionDetails>
            </Accordion>
          )}
          {/* Every purchase of the month, editable. */}
          <Accordion
            disableGutters
            slotProps={{ transition: { unmountOnExit: true } }}
            elevation={0}
            sx={{
              bgcolor: "rgb(255 255 255 / 0.6)",
              borderRadius: "1rem !important",
              "&::before": { display: "none" },
            }}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>Transactions</AccordionSummary>
            <AccordionDetails>
              <MonthDetail
                month={month}
                category={null}
                categories={categories}
                currency={currency}
              />
            </AccordionDetails>
          </Accordion>
          {/* "See more": the per-category split of this month. */}
          <Accordion
            disableGutters
            elevation={0}
            sx={{
              bgcolor: "rgb(255 255 255 / 0.6)",
              borderRadius: "1rem !important",
              "&::before": { display: "none" },
            }}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              Spending by category
            </AccordionSummary>
            <AccordionDetails className="flex flex-col gap-2">
              <p className="text-xs text-muted">
                Each purchase and each recurring payment counts under its main category;
                subcategories are added into their parent, and split purchases count by part.
              </p>
              {month.byCategory.length === 0 ? (
                <p className="text-sm text-muted">No spending recorded this month.</p>
              ) : (
                month.byCategory.map((c) => {
                  const share = month.expenses > 0 ? (c.amount / month.expenses) * 100 : 0;
                  const color = find(c.categoryId)?.color ?? FALLBACK_COLOR;
                  return (
                    <div key={c.categoryId ?? "none"} className="flex flex-col gap-1">
                      <div className="flex justify-between gap-2 text-sm">
                        <span className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="size-3 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          {find(c.categoryId)?.name ?? "Uncategorised"}
                        </span>
                        <span className="tabular-nums">{formatMoney(c.amount, currency)}</span>
                      </div>
                      <LinearProgress
                        variant="determinate"
                        value={share}
                        aria-hidden="true"
                        sx={{
                          height: "0.25rem",
                          borderRadius: 999,
                          bgcolor: "action.hover",
                          "& .MuiLinearProgress-bar": { bgcolor: color },
                        }}
                      />
                    </div>
                  );
                })
              )}
            </AccordionDetails>
          </Accordion>
        </div>
      </Collapse>
    </article>
  );
}

type DetailLine = { tx: Transaction; amount: number; date: string; merchant: string };

/** One purchase of a past month: tap Edit to fix the merchant, date, amount or category, or delete it. */
function TransactionLine({
  line,
  categories,
  currency,
  categoryName,
}: {
  line: DetailLine;
  categories: Category[];
  currency: CurrencyCode;
  categoryName: string;
}) {
  const { update, remove } = useMonthTransactionEdit();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { tx } = line;
  // A split purchase keeps its parts: only its name and date can be changed here.
  const isSplit = tx.splits.length > 0;

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const merchant = formString(form, "merchant").trim();
    const date = formString(form, "date");
    if (merchant === "" || date === "") {
      setError("Name and date are required");
      return;
    }
    const amount = isSplit ? tx.amount : parseAmount(formString(form, "amount"), currency);
    if (amount === null || amount <= 0) {
      setError(`Enter a valid amount in ${currency}`);
      return;
    }
    const categoryId = formString(form, "categoryId");
    update.mutate(
      {
        id: tx.id,
        input: {
          merchant,
          date,
          ...(!isSplit && { amount, categoryId: categoryId === "" ? null : categoryId }),
        },
      },
      {
        onSuccess: () => {
          setEditing(false);
        },
        onError: (err) => {
          setError(err instanceof Error ? err.message : "Could not save");
        },
      },
    );
  }

  if (!editing) {
    return (
      <li className="flex items-center justify-between gap-3">
        <span className="min-w-0 truncate">
          {line.merchant}{" "}
          <span className="text-xs text-muted">
            {line.date.slice(5)} · {categoryName}
          </span>
        </span>
        <span className="flex items-center gap-3">
          <span className="tabular-nums">{formatMoney(line.amount, currency)}</span>
          <button
            type="button"
            aria-label={`Edit ${line.merchant}`}
            className="text-xs font-medium text-brand-700"
            onClick={() => {
              setEditing(true);
            }}
          >
            Edit
          </button>
        </span>
      </li>
    );
  }

  return (
    <li className="rounded-2xl bg-white/60 p-3">
      <form onSubmit={submit} noValidate className="grid grid-cols-2 gap-2">
        <FormField id={`tx-m-${tx.id}`} name="merchant" label="Name" defaultValue={tx.merchant} />
        <DateField id={`tx-d-${tx.id}`} name="date" label="Date" defaultValue={tx.date} />
        {!isSplit && (
          <>
            <FormField
              id={`tx-a-${tx.id}`}
              name="amount"
              inputMode="decimal"
              label={`Amount (${currency})`}
              defaultValue={toInputAmount(tx.amount, currency)}
            />
            <select
              name="categoryId"
              aria-label="Category"
              defaultValue={tx.categoryId ?? ""}
              className="rounded-lg border border-line bg-surface px-3 py-2 text-sm"
            >
              <option value="">Uncategorised</option>
              <CategoryOptions categories={categories} direction="OUT" />
            </select>
          </>
        )}
        {isSplit && (
          <p className="col-span-2 text-xs text-muted">
            This purchase is split across categories; edit the split on the Transactions page.
          </p>
        )}
        {error && (
          <div className="col-span-2">
            <ErrorMessage message={error} />
          </div>
        )}
        <div className="col-span-2 flex flex-wrap gap-2">
          <Button type="submit" disabled={update.isPending}>
            Save
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setEditing(false);
              setError(null);
            }}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              if (window.confirm(`Delete "${tx.merchant}"?`)) remove.mutate(tx.id);
            }}
          >
            Delete
          </Button>
        </div>
      </form>
    </li>
  );
}

/** What a point on the chart is made of: the actual purchases of that month (for the picked category). */
function MonthDetail({
  month,
  category,
  categories,
  currency,
}: {
  month: HistoryMonth;
  category: string | null;
  categories: Category[];
  currency: CurrencyCode;
}) {
  const { data, isPending, isError } = useMonthTransactions(month.from, month.to);
  const find = (id: string | null) => categories.find((c) => c.id === id);
  const topOf = (id: string | null): string => (id ? (find(id)?.parentId ?? id) : "none");

  if (isPending) return <Spinner />;
  if (isError) return <ErrorMessage message="Could not load that month" />;

  // Count only the part of a transaction that belongs to the category (splits count by part).
  const lines = data
    .filter((t) => t.direction === "OUT" && t.currency === currency)
    .flatMap((t) => {
      const parts =
        t.splits.length > 0
          ? t.splits.map((p) => ({ categoryId: p.categoryId, amount: p.amount }))
          : [{ categoryId: t.categoryId, amount: t.amount }];
      return parts
        .filter((p) => category === null || topOf(p.categoryId) === category)
        .map((p) => ({
          tx: t,
          id: t.id,
          date: t.date,
          merchant: t.merchant,
          categoryId: p.categoryId,
          amount: p.amount,
        }));
    })
    .sort((a, b) => b.amount - a.amount);

  // Recurring payments of the month count as spending too (they are not editable here).
  const recurring = month.scheduled.filter(
    (p) => p.direction === "OUT" && (category === null || topOf(p.categoryId) === category),
  );
  const label =
    category === null
      ? "All spending"
      : category === "none"
        ? "Uncategorised"
        : (find(category)?.name ?? "");
  const sum = lines.reduce((t, l) => t + l.amount, 0) + recurring.reduce((t, p) => t + p.amount, 0);

  return (
    <section aria-label={`${monthLabel(month.month)} spending detail`} className="bubble p-5">
      <h3 className="text-sm font-semibold">
        {label} · {monthLabel(month.month)}:{" "}
        <span className="text-expense tabular-nums">{formatMoney(sum, currency)}</span>
      </h3>
      {lines.length === 0 && recurring.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Nothing recorded for this in that month.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-1 text-sm">
          {lines.map((l, i) => (
            <TransactionLine
              key={`${l.id}-${String(i)}`}
              line={l}
              categories={categories}
              currency={currency}
              categoryName={find(l.categoryId)?.name ?? "Uncategorised"}
            />
          ))}
          {recurring.map((p) => (
            <li key={`rec-${p.id}-${p.date}`} className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate">
                {p.name}{" "}
                <span className="text-xs text-muted">
                  {p.date.slice(5)} · {find(p.categoryId)?.name ?? "Uncategorised"} · recurring
                </span>
              </span>
              <span className="tabular-nums">{formatMoney(p.amount, currency)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** A tracker: one bubble per month for spending, card bills or net worth, optionally for one category. */
export function HistoryView({
  currency,
  categories,
  initialMetric = "spending",
  initialCategory = null,
  addSlot,
}: Props) {
  const [metric, setMetric] = useState<Metric>(initialMetric);
  const [category, setCategory] = useState<string | null>(initialCategory);
  const [months, setMonths] = useState(12);
  // The month whose dot was clicked on the chart.
  const [pickedMonth, setPickedMonth] = useState<string | null>(null);
  const { data, isPending, isError } = useHistory(currency, months);

  const top = categories.filter((c) => !c.parentId && c.direction === "OUT");
  const picked = category && category !== "none" ? categories.find((c) => c.id === category) : null;
  const newestFirst = data ? [...data.months].reverse() : [];
  const values = newestFirst.map((m) =>
    valueOf(m, metric, metric === "spending" ? category : null),
  );
  const chartMonths = [...newestFirst].reverse();
  const pickedData = chartMonths.find((m) => m.month === pickedMonth);
  const max = Math.max(1, ...values.map((v) => Math.abs(v ?? 0)));
  const total = values.reduce<number>((sum, v) => sum + (metric === "networth" ? 0 : (v ?? 0)), 0);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-3">
        <ToggleButtonGroup
          exclusive
          size="small"
          value={metric}
          aria-label="What to track"
          onChange={(_, next: Metric | null) => {
            if (next) setMetric(next);
          }}
          sx={{ bgcolor: "rgb(255 255 255 / 0.7)", borderRadius: 999 }}
        >
          {(Object.keys(METRIC_LABEL) as Metric[]).map((m) => (
            <ToggleButton key={m} value={m} sx={{ borderRadius: 999, px: 3 }}>
              {METRIC_LABEL[m]}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>

        {metric === "spending" && (
          <div role="group" aria-label="Category" className="flex flex-wrap justify-center gap-2">
            <Chip
              label="All categories"
              color={category === null ? "primary" : "default"}
              onClick={() => {
                setCategory(null);
              }}
            />
            {top.map((c) => (
              <Chip
                key={c.id}
                label={c.name}
                color={category === c.id ? "primary" : "default"}
                onClick={() => {
                  setCategory(c.id);
                }}
              />
            ))}
            <Chip
              label="Uncategorised"
              color={category === "none" ? "primary" : "default"}
              onClick={() => {
                setCategory("none");
              }}
            />
          </div>
        )}

        <ToggleButtonGroup
          exclusive
          size="small"
          value={months}
          aria-label="How far back"
          onChange={(_, next: number | null) => {
            if (next) setMonths(next);
          }}
        >
          {[6, 12, 24].map((n) => (
            <ToggleButton key={n} value={n} sx={{ borderRadius: 999, px: 2 }}>
              {n} months
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </div>

      {addSlot}

      {isPending ? (
        <Spinner />
      ) : isError ? (
        <ErrorMessage message="Could not load your history" />
      ) : (
        <>
          {metric !== "networth" && (
            <p className="text-center text-sm text-muted">
              {picked ? picked.name : category === "none" ? "Uncategorised" : "All categories"}:{" "}
              <strong className={METRIC_COLOR[metric]}>{formatMoney(total, currency)}</strong> over
              the last {months} months
            </p>
          )}
          <section aria-label="Trend" className="bubble p-5">
            <LineChart
              label={`${METRIC_LABEL[metric]} by month`}
              className={METRIC_COLOR[metric]}
              format={(v) => formatMoney(v, currency)}
              selected={chartMonths.findIndex((m) => m.month === pickedMonth)}
              onSelect={(i) => {
                const m = chartMonths[i];
                setPickedMonth(m && m.month !== pickedMonth ? m.month : null);
              }}
              points={chartMonths.map((m, i) => ({
                label: m.month.slice(5).replace(/^0/, ""),
                title: monthLabel(m.month),
                value: [...values].reverse()[i] ?? null,
              }))}
            />
          </section>
          {pickedMonth && metric === "spending" && pickedData && (
            <MonthDetail
              month={pickedData}
              category={category}
              categories={categories}
              currency={currency}
            />
          )}
          {pickedMonth && metric !== "spending" && (
            <p className="px-2 text-center text-sm text-muted">
              Open the month bubble below to see its {metric === "owed" ? "card bills" : "balances"}
              .
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-6">
            {newestFirst.map((m, i) => (
              <MonthBubble
                key={m.month}
                month={m}
                value={values[i] ?? null}
                metric={metric}
                size={9 + 4 * Math.sqrt(Math.abs(values[i] ?? 0) / max)}
                index={i}
                currency={currency}
                categories={categories}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
