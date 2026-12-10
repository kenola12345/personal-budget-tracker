import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { type Account, type CurrencyCode } from "@template/shared";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { formString } from "@/lib/form";
import { formatMoney, parseAmount } from "@/lib/money";

import { useDeleteAccount, useRecordBalance, useUpdateAccount } from "../api/account-queries";

type Props = {
  account: Account;
  mainCurrency: CurrencyCode;
  /** Accounts a card could be paid from (same currency, not a card). */
  bankOptions: Account[];
};

const KIND_LABEL = {
  BANK: "Bank",
  EMONEY: "E-money",
  CASH: "Cash",
  CREDIT_CARD: "Credit card",
  SAVINGS: "Savings",
  OTHER: "Other",
} as const;

// dnd-kit hands out ref callbacks and listeners together; the React Compiler lint misreads that as
// reading a ref during render. It is the documented usage.
/* eslint-disable react-hooks/refs */
/** One sortable account. The drag handle is a real button, so it works with the keyboard too. */
export function AccountRow({ account, mainCurrency, bankOptions }: Props) {
  const sortable = useSortable({ id: account.id });
  const [editing, setIsEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const record = useRecordBalance();
  const update = useUpdateAccount();
  const remove = useDeleteAccount();
  const isCard = account.kind === "CREDIT_CARD";

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = formString(new FormData(event.currentTarget), "amount");
    const entered = parseAmount(text, account.currency);
    if (entered === null) {
      setError(`Enter a valid amount in ${account.currency}`);
      return;
    }
    setError(null);
    // Cards are typed as "amount owed" but stored negative, so totals are simply a sum.
    const amount = isCard ? -Math.abs(entered) : entered;
    record.mutate(
      { id: account.id, amount },
      {
        onSuccess: () => {
          setIsEditing(false);
        },
        onError: () => {
          setError("Could not save the balance");
        },
      },
    );
  }

  const owed = isCard && account.balance !== null;
  const shown = owed ? Math.abs(account.balance ?? 0) : account.balance;

  return (
    <li
      ref={sortable.setNodeRef}
      style={{
        transform: CSS.Transform.toString(sortable.transform),
        transition: sortable.transition,
      }}
      className={`rounded-card border border-line bg-surface p-3 ${sortable.isDragging ? "relative z-10 shadow-lg" : ""} ${account.archived ? "opacity-60" : ""}`}
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          ref={sortable.setActivatorNodeRef}
          {...sortable.attributes}
          {...sortable.listeners}
          aria-label={`Reorder ${account.name}`}
          className="cursor-grab touch-none px-1 text-muted"
        >
          ⠿
        </button>
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-full"
          style={{ backgroundColor: `${account.color}26` }}
        >
          {account.icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{account.name}</p>
          <p className="text-xs text-muted">
            {account.customKindLabel ?? KIND_LABEL[account.kind]}
            {account.institution ? ` · ${account.institution}` : ""}
            {account.includeInTotal ? "" : " · hidden from totals"}
          </p>
        </div>
        <div className="text-right">
          <p
            className={`text-base font-semibold tabular-nums ${owed ? "text-owed" : "text-savings"}`}
          >
            {shown === null ? "—" : formatMoney(shown, account.currency)}
          </p>
          <p className="text-xs text-muted">
            {account.currency !== mainCurrency && (
              <span className="mr-1 rounded bg-page px-1 font-medium">{account.currency}</span>
            )}
            {owed ? "owed" : ""}
          </p>
        </div>
      </div>

      {isCard && (
        <div className="mt-2 flex items-center gap-2 pl-8 text-sm">
          <label htmlFor={`bank-${account.id}`} className="text-muted">
            Paid from
          </label>
          <select
            id={`bank-${account.id}`}
            value={account.linkedAccountId ?? ""}
            onChange={(e) => {
              update.mutate({ id: account.id, input: { linkedAccountId: e.target.value || null } });
            }}
            className="rounded-lg border border-line bg-surface px-2 py-1.5 text-sm"
          >
            <option value="">Not set</option>
            {bankOptions.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {editing ? (
        <form onSubmit={handleSubmit} className="mt-3 flex flex-wrap items-end gap-2" noValidate>
          <div className="flex flex-col gap-1">
            <label htmlFor={`amount-${account.id}`} className="text-xs font-medium">
              {isCard ? "Amount owed" : "Current balance"} ({account.currency})
            </label>
            <input
              id={`amount-${account.id}`}
              name="amount"
              inputMode="decimal"
              autoFocus
              className="rounded-lg border border-line bg-surface px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <Button type="submit" disabled={record.isPending}>
            Save
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setIsEditing(false);
              setError(null);
            }}
          >
            Cancel
          </Button>
          {error && <ErrorMessage message={error} />}
        </form>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2 pl-8 text-sm">
          <Button
            variant="secondary"
            onClick={() => {
              setIsEditing(true);
            }}
          >
            Update balance
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              update.mutate({ id: account.id, input: { includeInTotal: !account.includeInTotal } });
            }}
          >
            {account.includeInTotal ? "Hide from totals" : "Include in totals"}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              update.mutate({ id: account.id, input: { archived: !account.archived } });
            }}
          >
            {account.archived ? "Unarchive" : "Archive"}
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              if (window.confirm(`Delete ${account.name} and its balance history?`)) {
                remove.mutate(account.id);
              }
            }}
          >
            Delete
          </Button>
        </div>
      )}
    </li>
  );
}
