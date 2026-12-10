import type { Category, CurrencyCode, RecurringItem } from "@template/shared";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { FormField } from "@/components/ui/form-field";
import { Spinner } from "@/components/ui/spinner";
import { formString } from "@/lib/form";
import { formatMoney, parseAmount } from "@/lib/money";

import {
  useChangeRecurring,
  useClearOverride,
  useDeleteRecurring,
  useRecurring,
  useSetOverride,
  useUpdateRecurring,
} from "../api/recurring-queries";
import { RecurringForm } from "./recurring-form";

type Account = { id: string; name: string; currency: CurrencyCode };

const thisMonth = () => new Date().toLocaleDateString("sv-SE").slice(0, 7);

/** "2026-03 → now", "the start → 2026-09": the period the item applies to. */
const period = (item: RecurringItem): string =>
  `${item.startMonth ?? "the start"} → ${item.endMonth ?? "now"}`;

/** Job change, rent change, a raise: ends this item and starts a new one from the chosen month. */
function ChangeForm({ item, onDone }: { item: RecurringItem; onDone: () => void }) {
  const change = useChangeRecurring();
  const [error, setError] = useState<string | null>(null);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fromMonth = formString(form, "fromMonth");
    const amountText = formString(form, "amount");
    const amount = amountText === "" ? undefined : parseAmount(amountText, item.currency);
    const day = formString(form, "dayOfMonth");
    const name = formString(form, "name");
    if (amount === null) {
      setError(`Enter a valid amount in ${item.currency}`);
      return;
    }
    if (!fromMonth) {
      setError("Choose the month the change starts");
      return;
    }
    change.mutate(
      {
        id: item.id,
        input: {
          fromMonth,
          ...(amount !== undefined && { amount }),
          ...(day !== "" && { dayOfMonth: Number(day) }),
          ...(name !== "" && { name }),
        },
      },
      {
        onSuccess: onDone,
        onError: (err) => {
          setError(err instanceof Error ? err.message : "Could not save");
        },
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="mt-3 flex flex-col gap-2">
      <p className="text-xs text-muted">
        Up to the month before, the old values stay in your history. From the month you choose, the
        new ones apply. Leave a box empty to keep it the same.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <FormField
          id={`chg-from-${item.id}`}
          name="fromMonth"
          type="month"
          label="Starting from"
          defaultValue={thisMonth()}
        />
        <FormField
          id={`chg-name-${item.id}`}
          name="name"
          label="New name"
          placeholder={item.name}
        />
        <FormField
          id={`chg-amount-${item.id}`}
          name="amount"
          inputMode="decimal"
          label={`New amount (${item.currency})`}
        />
        {item.frequency !== "WEEKLY" && (
          <FormField
            id={`chg-day-${item.id}`}
            name="dayOfMonth"
            type="number"
            min={1}
            max={31}
            label="New day of month"
            placeholder={String(item.dayOfMonth ?? "")}
          />
        )}
      </div>
      {error && <ErrorMessage message={error} />}
      <div className="flex gap-2">
        <Button type="submit" disabled={change.isPending}>
          Apply change
        </Button>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** "This month it was different": overtime on a salary, an extra fee on the rent. */
function AdjustForm({ item, onDone }: { item: RecurringItem; onDone: () => void }) {
  const set = useSetOverride();
  const clear = useClearOverride();
  const [error, setError] = useState<string | null>(null);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const month = formString(form, "month");
    const amount = parseAmount(formString(form, "amount"), item.currency);
    if (!month || amount === null || amount <= 0) {
      setError("Choose a month and an amount");
      return;
    }
    set.mutate({ id: item.id, month, amount }, { onSuccess: onDone });
  }

  return (
    <div className="mt-3 flex flex-col gap-2">
      <form onSubmit={submit} noValidate className="grid grid-cols-2 gap-2">
        <FormField
          id={`adj-month-${item.id}`}
          name="month"
          type="month"
          label="Month"
          defaultValue={thisMonth()}
        />
        <FormField
          id={`adj-amount-${item.id}`}
          name="amount"
          inputMode="decimal"
          label={`What it really was (${item.currency})`}
        />
        <div className="col-span-2 flex gap-2">
          <Button type="submit" disabled={set.isPending}>
            Save month
          </Button>
          <Button variant="secondary" onClick={onDone}>
            Close
          </Button>
        </div>
      </form>
      {error && <ErrorMessage message={error} />}
      {item.overrides.length > 0 && (
        <ul className="flex flex-col gap-1 text-xs">
          {item.overrides.map((o) => (
            <li
              key={o.month}
              className="flex items-center justify-between rounded-full bg-white/60 px-3 py-1"
            >
              <span>
                {o.month}: {formatMoney(o.amount, item.currency)} (usual{" "}
                {formatMoney(item.amount, item.currency)})
              </span>
              <button
                type="button"
                className="text-danger"
                onClick={() => {
                  clear.mutate({ id: item.id, month: o.month });
                }}
              >
                Reset
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const WHEN = { MONTHLY: "Monthly", YEARLY: "Yearly", WEEKLY: "Weekly" } as const;

/** Salary, rent and other repeating items. They feed the cash-flow forecast later (Phase 6). */
export function RecurringView({
  accounts,
  categories,
  mainCurrency,
}: {
  accounts: Account[];
  categories: Category[];
  mainCurrency: string;
}) {
  const { data, isPending, isError } = useRecurring();
  const update = useUpdateRecurring();
  const remove = useDeleteRecurring();
  const [adding, setAdding] = useState(false);
  const [panel, setPanel] = useState<{ id: string; kind: "change" | "adjust" } | null>(null);

  if (accounts.length === 0) {
    return (
      <p className="rounded-card border border-dashed border-line p-6 text-center text-sm text-muted">
        Add an account on the Balances page first.
      </p>
    );
  }
  if (adding) {
    return (
      <RecurringForm
        accounts={accounts}
        categories={categories}
        onDone={() => {
          setAdding(false);
        }}
      />
    );
  }
  if (isPending) return <Spinner />;
  if (isError) return <ErrorMessage message="Could not load recurring items" />;

  const accountName = (id: string) => accounts.find((a) => a.id === id)?.name ?? "";

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button
          onClick={() => {
            setAdding(true);
          }}
        >
          Add recurring item
        </Button>
      </div>
      {data.length === 0 ? (
        <p className="rounded-card border border-dashed border-line p-6 text-center text-sm text-muted">
          Nothing yet. Add your salary, rent, phone and utilities.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {data.map((item) => (
            <li
              key={item.id}
              className={`rounded-card border border-line bg-surface p-3 ${item.active ? "" : "opacity-60"}`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item.name}</p>
                  <p className="text-xs text-muted">
                    {WHEN[item.frequency]} · {accountName(item.accountId)} ·{" "}
                    {!item.active ? "paused" : item.nextDue ? `next ${item.nextDue}` : "ended"}
                  </p>
                  <p className="text-xs text-muted">{period(item)}</p>
                </div>
                <p
                  className={`text-base font-semibold tabular-nums ${item.direction === "IN" ? "text-income" : "text-fixed"}`}
                >
                  {item.direction === "IN" ? "+" : "−"}
                  {formatMoney(item.nextAmount ?? item.amount, item.currency)}
                  {item.currency !== mainCurrency && (
                    <span className="ml-1 rounded bg-page px-1 text-xs font-medium text-muted">
                      {item.currency}
                    </span>
                  )}
                </p>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {item.endMonth === null && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setPanel(
                        panel?.id === item.id && panel.kind === "change"
                          ? null
                          : { id: item.id, kind: "change" },
                      );
                    }}
                  >
                    Change from a month
                  </Button>
                )}
                <Button
                  variant="secondary"
                  onClick={() => {
                    setPanel(
                      panel?.id === item.id && panel.kind === "adjust"
                        ? null
                        : { id: item.id, kind: "adjust" },
                    );
                  }}
                >
                  Adjust a month
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    update.mutate({ id: item.id, input: { active: !item.active } });
                  }}
                >
                  {item.active ? "Pause" : "Resume"}
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    if (window.confirm(`Delete "${item.name}"?`)) remove.mutate(item.id);
                  }}
                >
                  Delete
                </Button>
              </div>
              {panel?.id === item.id && panel.kind === "change" && (
                <ChangeForm
                  item={item}
                  onDone={() => {
                    setPanel(null);
                  }}
                />
              )}
              {panel?.id === item.id && panel.kind === "adjust" && (
                <AdjustForm
                  item={item}
                  onDone={() => {
                    setPanel(null);
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
