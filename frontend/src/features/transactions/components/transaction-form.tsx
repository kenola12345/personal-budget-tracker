import {
  type Category,
  createTransactionSchema,
  type CurrencyCode,
  type Direction,
  type Transaction,
} from "@template/shared";
import { type SubmitEvent, useState } from "react";

import { CategoryOptions } from "@/components/category-options";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { FormField } from "@/components/ui/form-field";
import { ApiError } from "@/lib/api-client";
import { formString } from "@/lib/form";
import { formatMoney, parseAmount, toInputAmount } from "@/lib/money";

import { useCreateTransaction, useUpdateTransaction } from "../api/transaction-queries";

export type AccountOption = { id: string; name: string; currency: CurrencyCode };

type Props = {
  accounts: AccountOption[];
  categories: Category[];
  /** Set to edit an existing transaction; omit to add a new one. */
  transaction?: Transaction;
  onDone: () => void;
};

type SplitRow = { categoryId: string; amount: string };

const selectClass = "rounded-lg border border-line bg-surface px-3 py-2 text-sm";
const today = () => new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD in local time

/** Add / edit a transaction. A split divides the amount across categories and must add up exactly. */
export function TransactionForm({ accounts, categories, transaction, onDone }: Props) {
  const create = useCreateTransaction();
  const update = useUpdateTransaction();
  const [direction, setDirection] = useState<Direction>(transaction?.direction ?? "OUT");
  const [accountId, setAccountId] = useState(transaction?.accountId ?? accounts[0]?.id ?? "");
  const [amountText, setAmountText] = useState(
    transaction ? toInputAmount(transaction.amount, transaction.currency) : "",
  );
  const [splitRows, setSplitRows] = useState<SplitRow[] | null>(
    transaction && transaction.splits.length > 0
      ? transaction.splits.map((s) => ({
          categoryId: s.categoryId,
          amount: toInputAmount(s.amount, transaction.currency),
        }))
      : null,
  );
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const account = accounts.find((a) => a.id === accountId);
  const currency = account?.currency ?? "JPY";
  const total = parseAmount(amountText, currency);
  const splitSum = (splitRows ?? []).reduce(
    (sum, r) => sum + (parseAmount(r.amount, currency) ?? 0),
    0,
  );

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => formString(form, key);
    const amount = parseAmount(amountText, currency);
    if (amount === null) {
      setErrors({ amount: `Enter a valid amount in ${currency}` });
      return;
    }
    let splits: { categoryId: string; amount: number }[] = [];
    if (splitRows) {
      for (const row of splitRows) {
        const part = parseAmount(row.amount, currency);
        if (part === null || !row.categoryId) {
          setErrors({ splits: "Every split part needs a category and an amount" });
          return;
        }
        splits.push({ categoryId: row.categoryId, amount: part });
      }
    } else {
      splits = [];
    }

    const parsed = createTransactionSchema.safeParse({
      accountId,
      date: text("date"),
      merchant: text("merchant"),
      amount,
      direction,
      categoryId: splitRows ? null : text("categoryId") || null,
      tags: text("tags")
        .split(/[,\s]+/)
        .map((t) => t.replace(/^#/, ""))
        .filter(Boolean),
      note: text("note") || null,
      splits,
    });
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    if (splitRows && splitSum !== amount) {
      setErrors({ splits: "Split parts must add up to the amount" });
      return;
    }
    setErrors({});
    setFormError(null);
    const options = {
      onSuccess: onDone,
      onError: (err: Error) => {
        setFormError(err instanceof ApiError ? err.message : "Could not save the transaction");
      },
    };
    if (transaction) update.mutate({ id: transaction.id, input: parsed.data }, options);
    else create.mutate(parsed.data, options);
  }

  const pending = create.isPending || update.isPending;

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4"
      noValidate
    >
      <h3 className="font-semibold">{transaction ? "Edit transaction" : "Add a transaction"}</h3>

      <div role="group" aria-label="Type" className="flex gap-2">
        {(["OUT", "IN"] as const).map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={direction === d}
            onClick={() => {
              setDirection(d);
              setSplitRows(null); // categories differ per direction
            }}
            className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium ${
              direction === d
                ? d === "OUT"
                  ? "border-expense text-expense"
                  : "border-income text-income"
                : "border-line text-muted"
            }`}
          >
            {d === "OUT" ? "Expense" : "Income"}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <FormField
          id="date"
          name="date"
          type="date"
          label="Date"
          defaultValue={transaction?.date ?? today()}
          error={errors.date}
        />
        <div className="flex flex-col gap-1">
          <label htmlFor="accountId" className="text-sm font-medium">
            Account
          </label>
          <select
            id="accountId"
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
          {errors.accountId && <ErrorMessage message={errors.accountId} />}
        </div>
      </div>

      <FormField
        id="merchant"
        name="merchant"
        label="Merchant"
        defaultValue={transaction?.merchant}
        error={errors.merchant}
      />
      <FormField
        id="amount"
        name="amount"
        label={`Amount (${currency})`}
        inputMode="decimal"
        value={amountText}
        onChange={(e) => {
          setAmountText(e.target.value);
        }}
        error={errors.amount}
      />

      {splitRows ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Split across categories</legend>
          {splitRows.map((row, index) => (
            <div key={index} className="flex gap-2">
              <select
                aria-label={`Part ${String(index + 1)} category`}
                value={row.categoryId}
                onChange={(e) => {
                  setSplitRows(
                    splitRows.map((r, i) =>
                      i === index ? { ...r, categoryId: e.target.value } : r,
                    ),
                  );
                }}
                className={`${selectClass} min-w-0 flex-1`}
              >
                <option value="">Category…</option>
                <CategoryOptions categories={categories} direction={direction} />
              </select>
              <input
                aria-label={`Part ${String(index + 1)} amount`}
                inputMode="decimal"
                value={row.amount}
                onChange={(e) => {
                  setSplitRows(
                    splitRows.map((r, i) => (i === index ? { ...r, amount: e.target.value } : r)),
                  );
                }}
                className="w-28 rounded-lg border border-line bg-surface px-3 py-2 text-sm tabular-nums"
              />
              {splitRows.length > 2 && (
                <Button
                  variant="danger"
                  aria-label={`Remove part ${String(index + 1)}`}
                  onClick={() => {
                    setSplitRows(splitRows.filter((_, i) => i !== index));
                  }}
                >
                  ✕
                </Button>
              )}
            </div>
          ))}
          <div className="flex items-center gap-2 text-sm">
            <Button
              variant="secondary"
              onClick={() => {
                setSplitRows([...splitRows, { categoryId: "", amount: "" }]);
              }}
            >
              Add part
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setSplitRows(null);
              }}
            >
              Don&apos;t split
            </Button>
            {total !== null && (
              <span className={splitSum === total ? "text-income" : "text-muted"}>
                {formatMoney(splitSum, currency)} of {formatMoney(total, currency)}
              </span>
            )}
          </div>
          {errors.splits && <ErrorMessage message={errors.splits} />}
        </fieldset>
      ) : (
        <div className="flex flex-col gap-1">
          <label htmlFor="categoryId" className="text-sm font-medium">
            Category
          </label>
          <select
            id="categoryId"
            name="categoryId"
            defaultValue={transaction?.categoryId ?? ""}
            className={selectClass}
          >
            <option value="">Uncategorised</option>
            <CategoryOptions categories={categories} direction={direction} />
          </select>
          <button
            type="button"
            className="self-start text-sm text-brand-600 underline"
            onClick={() => {
              setSplitRows([
                { categoryId: "", amount: "" },
                { categoryId: "", amount: "" },
              ]);
            }}
          >
            Split across categories
          </button>
        </div>
      )}

      <FormField
        id="tags"
        name="tags"
        label="Tags (optional)"
        placeholder="LA-trip-2026"
        defaultValue={transaction?.tags.join(" ")}
        error={errors.tags}
      />
      <FormField
        id="note"
        name="note"
        label="Note (optional)"
        defaultValue={transaction?.note ?? ""}
      />

      {formError && <ErrorMessage message={formError} />}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {transaction ? "Save" : "Add transaction"}
        </Button>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
