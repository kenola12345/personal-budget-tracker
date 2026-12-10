import type { Category, CurrencyCode } from "@template/shared";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { formatMoney } from "@/lib/money";

import { useDeleteRecurring, useRecurring, useUpdateRecurring } from "../api/recurring-queries";
import { RecurringForm } from "./recurring-form";

type Account = { id: string; name: string; currency: CurrencyCode };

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
                    {item.active ? `next ${item.nextDue}` : "paused"}
                  </p>
                </div>
                <p
                  className={`text-base font-semibold tabular-nums ${item.direction === "IN" ? "text-income" : "text-fixed"}`}
                >
                  {item.direction === "IN" ? "+" : "−"}
                  {formatMoney(item.amount, item.currency)}
                  {item.currency !== mainCurrency && (
                    <span className="ml-1 rounded bg-page px-1 text-xs font-medium text-muted">
                      {item.currency}
                    </span>
                  )}
                </p>
              </div>
              <div className="mt-2 flex gap-2">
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
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
