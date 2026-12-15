import type { BudgetProgress, Category, CurrencyCode } from "@template/shared";
import { type SubmitEvent, useState } from "react";

import { CategoryOptions } from "@/components/category-options";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { FormField } from "@/components/ui/form-field";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/api-client";
import { formString } from "@/lib/form";
import { formatMoney, parseAmount, toInputAmount } from "@/lib/money";

import {
  useBudgets,
  useCreateBudget,
  useDeleteBudget,
  useUpdateBudget,
} from "../api/budget-queries";
import { BudgetBar } from "./budget-bar";

function BudgetCard({ budget }: { budget: BudgetProgress }) {
  const update = useUpdateBudget();
  const remove = useDeleteBudget();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const limit = parseAmount(
      formString(new FormData(event.currentTarget), "limit"),
      budget.currency,
    );
    if (limit === null || limit <= 0) {
      setError(`Enter a valid amount in ${budget.currency}`);
      return;
    }
    update.mutate(
      { id: budget.id, input: { limit } },
      {
        onSuccess: () => {
          setEditing(false);
          setError(null);
        },
      },
    );
  }

  return (
    <li className="bubble flex flex-col gap-3 p-4">
      <BudgetBar budget={budget} />
      <p className="text-xs text-muted">
        {formatMoney(budget.spent, budget.currency)} of {formatMoney(budget.limit, budget.currency)}
      </p>
      {editing ? (
        <form onSubmit={save} noValidate className="flex flex-wrap items-start gap-2">
          <div className="w-44">
            <FormField
              id={`limit-${budget.id}`}
              name="limit"
              inputMode="decimal"
              label={`Monthly limit (${budget.currency})`}
              defaultValue={toInputAmount(budget.limit, budget.currency)}
              error={error ?? undefined}
            />
          </div>
          <Button type="submit" disabled={update.isPending}>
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
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setEditing(true);
            }}
          >
            Change limit
          </Button>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={budget.rollover}
              onChange={(e) => {
                update.mutate({ id: budget.id, input: { rollover: e.target.checked } });
              }}
            />
            Carry unspent money over
          </label>
          <Button
            variant="danger"
            onClick={() => {
              if (window.confirm("Delete this budget?")) remove.mutate(budget.id);
            }}
          >
            Delete
          </Button>
        </div>
      )}
    </li>
  );
}

function AddBudgetForm({
  categories,
  currency,
  onDone,
}: {
  categories: Category[];
  currency: CurrencyCode;
  onDone: () => void;
}) {
  const create = useCreateBudget();
  const [error, setError] = useState<string | null>(null);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const limit = parseAmount(formString(form, "limit"), currency);
    if (limit === null || limit <= 0) {
      setError(`Enter a valid amount in ${currency}`);
      return;
    }
    const categoryId = formString(form, "categoryId");
    create.mutate(
      {
        limit,
        currency,
        categoryId: categoryId === "" ? null : categoryId,
        rollover: formString(form, "rollover") === "on",
      },
      {
        onSuccess: onDone,
        onError: (err) => {
          setError(err instanceof ApiError ? err.message : "Could not save");
        },
      },
    );
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label="Add a budget"
      className="bubble flex flex-col gap-3 p-5"
    >
      <h3 className="font-semibold">Add a budget</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          For
          <select
            name="categoryId"
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm"
          >
            <option value="">Everything (overall)</option>
            <CategoryOptions categories={categories} direction="OUT" />
          </select>
        </label>
        <FormField
          id="budget-limit"
          name="limit"
          inputMode="decimal"
          label={`Monthly limit (${currency})`}
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="rollover" />
        Carry unspent money over to next month
      </label>
      {error && <ErrorMessage message={error} />}
      <div className="flex gap-2">
        <Button type="submit" disabled={create.isPending}>
          Add budget
        </Button>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** A monthly limit per category (or for everything), with how much of it is used. */
export function BudgetsView({
  categories,
  currency,
}: {
  categories: Category[];
  currency: CurrencyCode;
}) {
  const { data, isPending, isError } = useBudgets();
  const [adding, setAdding] = useState(false);
  if (isPending) return <Spinner />;
  if (isError) return <ErrorMessage message="Could not load your budgets" />;

  return (
    <div className="flex flex-col gap-4">
      <div>
        {adding ? (
          <AddBudgetForm
            categories={categories}
            currency={currency}
            onDone={() => {
              setAdding(false);
            }}
          />
        ) : (
          <Button
            onClick={() => {
              setAdding(true);
            }}
          >
            Add a budget
          </Button>
        )}
      </div>
      {data.budgets.length === 0 ? (
        <p className="bubble p-6 text-center text-sm text-muted">
          No budgets yet. Set a monthly limit for a category like Eating out, or for everything.
        </p>
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Budgets">
          {data.budgets.map((b) => (
            <BudgetCard key={b.id} budget={b} />
          ))}
        </ul>
      )}
      <p className="px-1 text-xs text-muted">
        Spending counts purchases and recurring payments of this budget month (from {data.from}). A
        budget for a category includes its subcategories.
      </p>
    </div>
  );
}
