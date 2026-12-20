import type { CategoryKey, Expense } from "@template/shared";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { FormField } from "@/components/ui/form-field";
import { ApiError } from "@/lib/api-client";
import { todayIso } from "@/lib/dates";
import { formString } from "@/lib/form";
import { parseYen } from "@/lib/money";

import { useCreateExpense, useUpdateExpense } from "../api/finance-queries";
import { CategorySelect } from "./category-select";

/** Add something you spent (cash, a shop that is not on a statement...) or edit an entry. */
export function ExpenseForm({
  expense,
  date,
  onDone,
}: {
  expense?: Expense;
  date?: string;
  onDone?: () => void;
}) {
  const create = useCreateExpense();
  const update = useUpdateExpense();
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const amount = parseYen(formString(data, "amount"));
    const next: Partial<Record<string, string>> = {};
    if (amount === null || amount <= 0) next.amount = "Enter the amount in yen";
    if (formString(data, "merchant").trim() === "") next.merchant = "What was it?";
    if (formString(data, "date") === "") next.date = "Pick a date";
    setErrors(next);
    if (Object.keys(next).length > 0 || amount === null) return;

    const category = formString(data, "category") as CategoryKey | "";
    const base = {
      date: formString(data, "date"),
      merchant: formString(data, "merchant").trim(),
      amount,
    };
    const callbacks = {
      onSuccess: () => {
        setFormError(null);
        setSaved(true);
        if (!expense) form.reset();
        onDone?.();
      },
      onError: (err: Error) => {
        setSaved(false);
        setFormError(err instanceof ApiError ? err.message : "Could not save");
      },
    };
    if (expense) {
      update.mutate(
        { id: expense.id, input: { ...base, ...(category && { category }) } },
        callbacks,
      );
    } else {
      create.mutate({ ...base, ...(category && { category }) }, callbacks);
    }
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label={expense ? "Edit spending" : "Add spending"}
      className="flex flex-col gap-3"
    >
      <FormField
        id={`merchant-${expense?.id ?? "new"}`}
        name="merchant"
        label="What was it?"
        defaultValue={expense?.merchant ?? ""}
        error={errors.merchant}
      />
      <FormField
        id={`amount-${expense?.id ?? "new"}`}
        name="amount"
        label="Amount (¥)"
        inputMode="numeric"
        defaultValue={expense ? String(expense.amount) : ""}
        error={errors.amount}
      />
      <FormField
        id={`date-${expense?.id ?? "new"}`}
        name="date"
        type="date"
        label="Date"
        defaultValue={expense?.date ?? date ?? todayIso()}
        error={errors.date}
      />
      <CategorySelect
        id={`category-${expense?.id ?? "new"}`}
        defaultValue={expense?.category ?? ""}
        allowGuess={!expense}
      />
      {formError && <ErrorMessage message={formError} />}
      {saved && !expense && (
        <p role="status" className="text-sm text-income">
          Saved. Add another or go back home.
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={create.isPending || update.isPending}>
          {expense ? "Save" : "Add spending"}
        </Button>
        {expense && onDone && (
          <Button variant="secondary" onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
