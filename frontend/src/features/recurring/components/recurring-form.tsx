import {
  type Category,
  createRecurringSchema,
  type CurrencyCode,
  type Direction,
  FREQUENCIES,
  type Frequency,
} from "@template/shared";
import { type SubmitEvent, useState } from "react";

import { CategoryOptions } from "@/components/category-options";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { FormField } from "@/components/ui/form-field";
import { ApiError } from "@/lib/api-client";
import { formString } from "@/lib/form";
import { parseAmount } from "@/lib/money";

import { useCreateRecurring } from "../api/recurring-queries";

type Account = { id: string; name: string; currency: CurrencyCode };

const selectClass = "rounded-lg border border-line bg-surface px-3 py-2 text-sm";
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const FREQUENCY_LABEL: Record<Frequency, string> = {
  MONTHLY: "Every month",
  YEARLY: "Every year",
  WEEKLY: "Every week",
};

/** Salary, rent, utilities, phone... anything that repeats. */
export function RecurringForm({
  accounts,
  categories,
  onDone,
}: {
  accounts: Account[];
  categories: Category[];
  onDone: () => void;
}) {
  const create = useCreateRecurring();
  const [direction, setDirection] = useState<Direction>("OUT");
  const [frequency, setFrequency] = useState<Frequency>("MONTHLY");
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const currency = accounts.find((a) => a.id === accountId)?.currency ?? "JPY";

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => formString(form, key);
    const amount = parseAmount(text("amount"), currency);
    if (amount === null) {
      setErrors({ amount: `Enter a valid amount in ${currency}` });
      return;
    }
    const num = (key: string) => (text(key) === "" ? null : Number(text(key)));
    const parsed = createRecurringSchema.safeParse({
      name: text("name"),
      amount,
      direction,
      frequency,
      dayOfMonth: frequency === "WEEKLY" ? null : num("dayOfMonth"),
      monthOfYear: frequency === "YEARLY" ? num("monthOfYear") : null,
      dayOfWeek: frequency === "WEEKLY" ? num("dayOfWeek") : null,
      accountId,
      categoryId: text("categoryId") || null,
      startMonth: text("startMonth") || null,
      endMonth: text("endMonth") || null,
    });
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    setFormError(null);
    create.mutate(parsed.data, {
      onSuccess: onDone,
      onError: (err) => {
        setFormError(err instanceof ApiError ? err.message : "Could not save");
      },
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4"
      noValidate
    >
      <h3 className="font-semibold">Add a recurring item</h3>
      <div role="group" aria-label="Type" className="flex gap-2">
        {(["OUT", "IN"] as const).map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={direction === d}
            onClick={() => {
              setDirection(d);
            }}
            className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium ${
              direction === d
                ? d === "OUT"
                  ? "border-expense text-expense"
                  : "border-income text-income"
                : "border-line text-muted"
            }`}
          >
            {d === "OUT" ? "Payment (rent, bills…)" : "Income (salary…)"}
          </button>
        ))}
      </div>
      <FormField id="rec-name" name="name" label="Name" placeholder="Rent" error={errors.name} />
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="rec-account" className="text-sm font-medium">
            Account
          </label>
          <select
            id="rec-account"
            value={accountId}
            onChange={(e) => {
              setAccountId(e.target.value);
            }}
            className={selectClass}
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.currency})
              </option>
            ))}
          </select>
        </div>
        <FormField
          id="rec-amount"
          name="amount"
          label={`Amount (${currency})`}
          inputMode="decimal"
          error={errors.amount}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="rec-frequency" className="text-sm font-medium">
          How often
        </label>
        <select
          id="rec-frequency"
          value={frequency}
          onChange={(e) => {
            setFrequency(e.target.value as Frequency);
          }}
          className={selectClass}
        >
          {FREQUENCIES.map((f) => (
            <option key={f} value={f}>
              {FREQUENCY_LABEL[f]}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {frequency === "YEARLY" && (
          <div className="flex flex-col gap-1">
            <label htmlFor="rec-month" className="text-sm font-medium">
              Month
            </label>
            <select id="rec-month" name="monthOfYear" className={selectClass} defaultValue="">
              <option value="">Choose…</option>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
            {errors.monthOfYear && <ErrorMessage message={errors.monthOfYear} />}
          </div>
        )}
        {frequency !== "WEEKLY" ? (
          <FormField
            id="rec-day"
            name="dayOfMonth"
            type="number"
            min={1}
            max={31}
            label="Day of the month"
            placeholder="25"
            error={errors.dayOfMonth}
          />
        ) : (
          <div className="flex flex-col gap-1">
            <label htmlFor="rec-weekday" className="text-sm font-medium">
              Weekday
            </label>
            <select id="rec-weekday" name="dayOfWeek" className={selectClass} defaultValue="">
              <option value="">Choose…</option>
              {WEEKDAYS.map((w, i) => (
                <option key={w} value={i}>
                  {w}
                </option>
              ))}
            </select>
            {errors.dayOfWeek && <ErrorMessage message={errors.dayOfWeek} />}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="rec-category" className="text-sm font-medium">
          Category (optional)
        </label>
        <select id="rec-category" name="categoryId" className={selectClass} defaultValue="">
          <option value="">Uncategorised</option>
          <CategoryOptions categories={categories} direction={direction} />
        </select>
      </div>
      {formError && <ErrorMessage message={formError} />}
      <div className="grid grid-cols-2 gap-3">
        <FormField
          id="rec-start"
          name="startMonth"
          type="month"
          label="Starts (optional)"
          error={errors.startMonth}
        />
        <FormField
          id="rec-end"
          name="endMonth"
          type="month"
          label="Ends (optional)"
          error={errors.endMonth}
        />
      </div>
      <p className="text-xs text-muted">
        Leave the start empty for something that was already running before you began tracking, and
        the end empty if it is still going.
      </p>
      <div className="flex gap-2">
        <Button type="submit" disabled={create.isPending}>
          Add
        </Button>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
