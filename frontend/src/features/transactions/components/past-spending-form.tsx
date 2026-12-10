import Collapse from "@mui/material/Collapse";
import type { Category, CurrencyCode } from "@template/shared";
import { type SubmitEvent, useState } from "react";

import { CategoryOptions } from "@/components/category-options";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { ErrorMessage } from "@/components/ui/error-message";
import { ApiError } from "@/lib/api-client";
import { formString } from "@/lib/form";
import { formatMoney, parseAmount } from "@/lib/money";

import { useCreateTransaction } from "../api/transaction-queries";

type Props = {
  accounts: { id: string; name: string; currency: CurrencyCode }[];
  categories: Category[];
  /** Budget months start on this day, so the entry is dated inside the right month. */
  monthStartDay: number;
  /** Called after each saved entry so the page can refresh its history. */
  onAdded: () => void;
};

const pad = (n: number): string => String(n).padStart(2, "0");
const previousMonth = (): string => {
  const d = new Date();
  d.setUTCMonth(d.getUTCMonth() - 1);
  return `${String(d.getUTCFullYear())}-${pad(d.getUTCMonth() + 1)}`;
};

const field = "rounded-full border border-line bg-white/80 px-4 py-2 text-sm";

/** Back-fill a month you didn't track: pick the month, a category and what you spent. */
export function PastSpendingForm({ accounts, categories, monthStartDay, onAdded }: Props) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const create = useCreateTransaction();
  const currency = accounts.find((a) => a.id === accountId)?.currency ?? "JPY";

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const month = formString(data, "month");
    const amount = parseAmount(formString(data, "amount"), currency);
    if (!/^\d{4}-\d{2}$/.test(month)) {
      setError("Choose a month");
      return;
    }
    if (!accountId) {
      setError("Choose an account");
      return;
    }
    if (amount === null || amount <= 0) {
      setError(`Enter an amount in ${currency}`);
      return;
    }
    setError(null);
    const categoryId = formString(data, "categoryId") || null;
    // Dated on the budget month's first day, so it always lands in the month you picked.
    const date = `${month}-${pad(Math.min(monthStartDay, 28))}`;
    create.mutate(
      { accountId, date, merchant: "Past spending", amount, direction: "OUT", categoryId },
      {
        onSuccess: () => {
          setDone(`Added ${formatMoney(amount, currency)} to ${month}. Add another?`);
          form.reset();
          onAdded();
        },
        onError: (err) => {
          setError(err instanceof ApiError ? err.message : "Could not save");
        },
      },
    );
  }

  return (
    <div className="bubble flex flex-col gap-3 self-center rounded-[2rem]! px-6 py-4">
      <Button
        variant="secondary"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
      >
        {open ? "Close" : "Add past spending"}
      </Button>
      <Collapse in={open} unmountOnExit>
        <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3" noValidate>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Month
            <DateField
              id="past-month"
              mode="month"
              name="month"
              label="Month"
              defaultValue={previousMonth()}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Account
            <select
              value={accountId}
              onChange={(e) => {
                setAccountId(e.target.value);
              }}
              className={field}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.currency})
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Category
            <select name="categoryId" defaultValue="" className={field}>
              <option value="">Uncategorised</option>
              <CategoryOptions categories={categories} direction="OUT" />
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Amount spent ({currency})
            <input name="amount" inputMode="decimal" className={`${field} tabular-nums`} />
          </label>
          <Button type="submit" disabled={create.isPending}>
            Add
          </Button>
        </form>
        {error && <ErrorMessage message={error} />}
        {done && !error && (
          <p role="status" className="mt-2 text-sm text-income">
            {done}
          </p>
        )}
      </Collapse>
    </div>
  );
}
