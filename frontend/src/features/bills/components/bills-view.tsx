import type { Bill, Category, CurrencyCode } from "@template/shared";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { ErrorMessage } from "@/components/ui/error-message";
import { FormField } from "@/components/ui/form-field";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/api-client";
import { formString } from "@/lib/form";
import { formatMoney, parseAmount } from "@/lib/money";

import { useBills, useCreateBill, useDeleteBill, usePayBill } from "../api/bill-queries";

type AccountOption = {
  id: string;
  name: string;
  currency: string;
  kind: string;
  archived: boolean;
};

type Props = {
  categories: Category[];
  accounts: AccountOption[];
  /** Paying changes bank balances, so the page refreshes the balances after it. */
  onPaid: () => void;
};

const STATUS_STYLE = {
  UPCOMING: "bg-owed/15 text-owed",
  OVERDUE: "bg-overdue/15 text-overdue",
  PAID: "bg-income/15 text-income",
} as const;

const STATUS_LABEL = { UPCOMING: "Upcoming", OVERDUE: "Overdue", PAID: "Paid" } as const;

function countdown(bill: Bill): string {
  if (bill.status === "PAID") return `Paid ${bill.paidAt?.slice(0, 10) ?? ""}`;
  if (bill.daysUntil === 0) return "Due today";
  if (bill.daysUntil === 1) return "Due tomorrow";
  if (bill.daysUntil > 0) return `Due in ${String(bill.daysUntil)} days`;
  return `${String(-bill.daysUntil)} days overdue`;
}

function BillCard({ bill, categories, accounts, onPaid }: { bill: Bill } & Props) {
  const pay = usePayBill();
  const remove = useDeleteBill();
  const [fromAccountId, setFromAccountId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const banks = accounts.filter(
    (a) => a.kind !== "CREDIT_CARD" && a.currency === bill.currency && !a.archived,
  );
  const linked = banks.find((b) => b.id === bill.linkedAccountId);
  const categoryName = (id: string | null) =>
    categories.find((c) => c.id === id)?.name ?? "Uncategorised";
  const amountClass =
    bill.status === "PAID"
      ? "text-income"
      : bill.status === "OVERDUE"
        ? "text-overdue"
        : "text-owed";

  function handlePay() {
    const source = linked?.id ?? fromAccountId;
    const sourceName = banks.find((b) => b.id === source)?.name ?? "";
    if (
      !window.confirm(
        `Mark paid and subtract ${formatMoney(bill.totalAmount, bill.currency)} from ${sourceName}?`,
      )
    ) {
      return;
    }
    setError(null);
    pay.mutate(
      { id: bill.id, input: linked ? {} : { fromAccountId } },
      {
        onSuccess: onPaid,
        onError: (err) => {
          setError(err instanceof ApiError ? err.message : "Could not mark the bill as paid");
        },
      },
    );
  }

  return (
    <li className="rounded-card border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium">{bill.accountName}</p>
          <p className="text-sm text-muted">
            {bill.paymentDate} · {countdown(bill)}
          </p>
        </div>
        <div className="text-right">
          <p className={`text-xl font-bold tabular-nums ${amountClass}`}>
            {formatMoney(bill.totalAmount, bill.currency)}
          </p>
          <span
            className={`rounded px-1.5 py-0.5 text-xs font-medium ${STATUS_STYLE[bill.status]}`}
          >
            {STATUS_LABEL[bill.status]}
          </span>
        </div>
      </div>

      {bill.byMerchant.length === 0 && (
        <div className="mt-3 flex items-center gap-3 text-sm">
          <span className="text-muted">Added by hand</span>
          <Button
            variant="danger"
            onClick={() => {
              if (window.confirm("Delete this bill?")) remove.mutate(bill.id);
            }}
          >
            Delete
          </Button>
        </div>
      )}
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted">What this bill is made of</summary>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-1 font-medium">By category</p>
            <ul className="flex flex-col gap-1">
              {bill.byCategory.map((c) => (
                <li key={c.key ?? "none"} className="flex justify-between tabular-nums">
                  <span>{categoryName(c.key)}</span>
                  <span>{formatMoney(c.amount, bill.currency)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-1 font-medium">Top merchants</p>
            <ul className="flex flex-col gap-1">
              {bill.byMerchant.map((m) => (
                <li key={m.key ?? "none"} className="flex justify-between gap-2 tabular-nums">
                  <span className="truncate">{m.key}</span>
                  <span>{formatMoney(m.amount, bill.currency)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </details>

      {bill.status !== "PAID" && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!linked && (
            <>
              <label className="sr-only" htmlFor={`from-${bill.id}`}>
                Pay from
              </label>
              <select
                id={`from-${bill.id}`}
                value={fromAccountId}
                onChange={(e) => {
                  setFromAccountId(e.target.value);
                }}
                className="rounded-lg border border-line bg-surface px-3 py-2 text-sm"
              >
                <option value="">Pay from…</option>
                {banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </>
          )}
          <Button onClick={handlePay} disabled={pay.isPending || (!linked && fromAccountId === "")}>
            Mark as paid{linked ? ` (from ${linked.name})` : ""}
          </Button>
        </div>
      )}
      {error && <ErrorMessage message={error} />}
    </li>
  );
}

/** "How much do I owe?": card bills, soonest first, with what is behind each one. */
/** Add a bill by hand: any account (a credit card is not needed), what it is, the day it is paid and the amount. */
function AddBillForm({ accounts, onDone }: { accounts: AccountOption[]; onDone: () => void }) {
  const create = useCreateBill();
  const cards = accounts.filter((a) => !a.archived);
  const [accountId, setAccountId] = useState(cards[0]?.id ?? "");
  const [paid, setPaid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const currency = (cards.find((c) => c.id === accountId)?.currency ?? "JPY") as CurrencyCode;

  if (cards.length === 0) {
    return (
      <p className="rounded-card border border-dashed border-line p-4 text-sm text-muted">
        Add an account on the Balances page first.
      </p>
    );
  }
  const isCard = accounts.find((a) => a.id === accountId)?.kind === "CREDIT_CARD";

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const paymentDate = formString(form, "paymentDate");
    const name = formString(form, "name").trim();
    const totalAmount = parseAmount(formString(form, "amount"), currency);
    if (!paymentDate) {
      setError("Choose the debit date");
      return;
    }
    if (totalAmount === null || totalAmount <= 0) {
      setError(`Enter a valid amount in ${currency}`);
      return;
    }
    if (!isCard && name === "") {
      setError("Say what this bill is, for example Electricity");
      return;
    }
    create.mutate(
      {
        accountId,
        paymentDate,
        totalAmount,
        ...(name && { name }),
        ...(paid && { alreadyPaid: true }),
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
      className="bubble flex flex-col gap-3 p-5"
      aria-label="Add a bill"
    >
      <h3 className="font-semibold">Add a bill</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          Account
          <select
            value={accountId}
            onChange={(e) => {
              setAccountId(e.target.value);
            }}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm"
          >
            {cards.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.currency})
              </option>
            ))}
          </select>
        </label>
        <FormField
          id="new-bill-name"
          name="name"
          label={isCard ? "Name (optional)" : "What is it?"}
          placeholder="Electricity"
        />
        <DateField id="new-bill-date" name="paymentDate" label="Debit date" />
        <FormField
          id="new-bill-amount"
          name="amount"
          inputMode="decimal"
          label={`Amount (${currency})`}
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={paid}
          onChange={(e) => {
            setPaid(e.target.checked);
          }}
        />
        Already paid (an old bill: add it to my history and leave my balances as they are)
      </label>
      {error && <ErrorMessage message={error} />}
      <div className="flex gap-2">
        <Button type="submit" disabled={create.isPending}>
          Add bill
        </Button>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function BillsView(props: Props) {
  const [adding, setAdding] = useState(false);
  const { data, isPending, isError } = useBills();
  if (isPending) return <Spinner />;
  if (isError) return <ErrorMessage message="Could not load your bills" />;
  const open = data.filter((b) => b.status !== "PAID");
  const paid = data.filter((b) => b.status === "PAID").reverse();
  return (
    <div className="flex flex-col gap-6">
      <div>
        {adding ? (
          <AddBillForm
            accounts={props.accounts}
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
            Add a bill
          </Button>
        )}
      </div>
      {data.length === 0 && (
        <p className="rounded-card border border-dashed border-line p-6 text-center text-sm text-muted">
          No bills yet. Import a card statement, or add a bill by hand.
        </p>
      )}
      {open.length > 0 && (
        <ul className="flex flex-col gap-3" aria-label="Bills to pay">
          {open.map((b) => (
            <BillCard key={b.id} bill={b} {...props} />
          ))}
        </ul>
      )}
      {paid.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-muted">Paid</h3>
          <ul className="flex flex-col gap-3">
            {paid.map((b) => (
              <BillCard key={b.id} bill={b} {...props} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
