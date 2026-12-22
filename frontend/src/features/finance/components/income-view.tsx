import type { Income } from "@template/shared";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { dayLabel, monthLabel } from "@/lib/dates";
import { formatYen } from "@/lib/money";

import { useDeleteIncome, useIncomes } from "../api/finance-queries";
import { IncomeForm } from "./income-form";

function IncomeRow({ income }: { income: Income }) {
  const remove = useDeleteIncome();
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <li className="row p-3">
        <IncomeForm
          income={income}
          onDone={() => {
            setEditing(false);
          }}
        />
      </li>
    );
  }
  return (
    <li className="row flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
      <span className="min-w-0 flex-1 basis-28">
        <span className="block truncate font-medium">{income.label}</span>
        <span className="block text-xs text-muted">{dayLabel(income.date)}</span>
      </span>
      <span className="shrink-0 num font-medium whitespace-nowrap text-income">
        {formatYen(income.amount)}
      </span>
      <span className="flex w-full justify-end gap-1 sm:w-auto">
        <Button
          variant="secondary"
          aria-label={`Edit ${income.label}`}
          onClick={() => {
            setEditing(true);
          }}
        >
          Edit
        </Button>
        <Button
          variant="danger"
          aria-label={`Delete ${income.label}`}
          onClick={() => {
            if (window.confirm(`Delete ${income.label}?`)) remove.mutate(income.id);
          }}
        >
          Delete
        </Button>
      </span>
    </li>
  );
}

/** What came in during the month (salary, overtime, anything else), with a form to add more. */
export function IncomeView({ month }: { month: string }) {
  const { data, isPending, isError, isPlaceholderData } = useIncomes(month);
  const total = (data ?? []).reduce((sum, i) => sum + i.amount, 0);
  return (
    <div className="flex flex-col gap-4">
      <section
        aria-label="Came in"
        aria-busy={isPlaceholderData}
        className={`card flex flex-col gap-5 p-5 transition-opacity md:p-6 ${isPlaceholderData ? "opacity-60" : ""}`}
      >
        <div>
          <p className="eyebrow">Came in in {monthLabel(month)}</p>
          <p className="mt-1 num text-4xl font-medium text-income">{formatYen(total)}</p>
        </div>
        {isPending ? (
          <Spinner />
        ) : isError ? (
          <ErrorMessage message="Could not load your income" />
        ) : data.length === 0 ? (
          <p className="row border-dashed px-4 py-6 text-center text-sm text-muted">
            Nothing added for this month yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-2" aria-label="Income">
            {data.map((i) => (
              <IncomeRow key={i.id} income={i} />
            ))}
          </ul>
        )}
      </section>
      <section aria-label="Add income" className="card flex flex-col gap-4 p-5 md:p-6">
        <h3 className="text-sm font-semibold">Add income</h3>
        <IncomeForm month={month} />
      </section>
    </div>
  );
}
