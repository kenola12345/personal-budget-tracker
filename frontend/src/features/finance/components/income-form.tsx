import type { Income } from "@template/shared";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { FormField } from "@/components/ui/form-field";
import { ApiError } from "@/lib/api-client";
import { todayIso } from "@/lib/dates";
import { formString } from "@/lib/form";
import { parseYen } from "@/lib/money";

import { useCreateIncome, useUpdateIncome } from "../api/finance-queries";

/** Add the salary you got (this month or a past one) or edit an entry. */
export function IncomeForm({
  income,
  month,
  onDone,
}: {
  income?: Income;
  /** New entries start on the 25th-ish of the month being looked at; just a default, any date works. */
  month?: string;
  onDone?: () => void;
}) {
  const create = useCreateIncome();
  const update = useUpdateIncome();
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const amount = parseYen(formString(data, "amount"));
    const next: Partial<Record<string, string>> = {};
    if (amount === null || amount <= 0) next.amount = "Enter the amount in yen";
    if (formString(data, "date") === "") next.date = "Pick a date";
    setErrors(next);
    if (Object.keys(next).length > 0 || amount === null) return;

    const input = {
      date: formString(data, "date"),
      label: formString(data, "label").trim() || "Salary",
      amount,
    };
    const callbacks = {
      onSuccess: () => {
        setFormError(null);
        if (!income) form.reset();
        onDone?.();
      },
      onError: (err: Error) => {
        setFormError(err instanceof ApiError ? err.message : "Could not save");
      },
    };
    if (income) update.mutate({ id: income.id, input }, callbacks);
    else create.mutate(input, callbacks);
  }

  const today = todayIso();
  const startDate = income?.date ?? (month && month !== today.slice(0, 7) ? `${month}-25` : today);
  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label={income ? "Edit income" : "Add income"}
      className="flex flex-col gap-3"
    >
      <FormField
        id={`label-${income?.id ?? "new"}`}
        name="label"
        label="What is it?"
        placeholder="Salary"
        defaultValue={income?.label ?? ""}
      />
      <FormField
        id={`income-amount-${income?.id ?? "new"}`}
        name="amount"
        label="Amount (¥)"
        inputMode="numeric"
        defaultValue={income ? String(income.amount) : ""}
        error={errors.amount}
      />
      <FormField
        id={`income-date-${income?.id ?? "new"}`}
        name="date"
        type="date"
        label="Date you got it"
        defaultValue={startDate}
        error={errors.date}
      />
      {formError && <ErrorMessage message={formError} />}
      <div className="flex gap-2">
        <Button type="submit" disabled={create.isPending || update.isPending}>
          {income ? "Save" : "Add income"}
        </Button>
        {income && onDone && (
          <Button variant="secondary" onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
