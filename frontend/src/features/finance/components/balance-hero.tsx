import { type Account, ACCOUNT_KINDS, type AccountKind } from "@template/shared";
import { memo,type SubmitEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { FormField } from "@/components/ui/form-field";
import { dayLabel } from "@/lib/dates";
import { formString } from "@/lib/form";
import { formatYen, parseYen } from "@/lib/money";

import { useCreateAccount, useDeleteAccount, useUpdateAccount } from "../api/finance-queries";

const KIND_LABEL: Record<AccountKind, string> = {
  CHECKING: "Checking",
  SAVINGS: "Savings",
  CASH: "Cash",
  OTHER: "Other",
};

/** One place that holds money. The balance is typed in by hand: nothing here changes it by itself. */
function AccountRow({ account }: { account: Account }) {
  const update = useUpdateAccount();
  const remove = useDeleteAccount();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const balance = parseYen(formString(data, "balance"));
    if (balance === null) {
      setError("Enter the balance in yen");
      return;
    }
    update.mutate(
      { id: account.id, input: { balance, name: formString(data, "name").trim() || account.name } },
      {
        onSuccess: () => {
          setEditing(false);
          setError(null);
        },
      },
    );
  }

  if (editing) {
    return (
      <li className="row p-3">
        <form
          onSubmit={save}
          noValidate
          className="flex flex-col gap-3"
          aria-label={`Edit ${account.name}`}
        >
          <FormField
            id={`acc-name-${account.id}`}
            name="name"
            label="Name"
            defaultValue={account.name}
          />
          <FormField
            id={`acc-balance-${account.id}`}
            name="balance"
            label="Balance now (¥)"
            inputMode="numeric"
            defaultValue={String(account.balance)}
            error={error ?? undefined}
          />
          <div className="flex flex-wrap gap-2">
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
            <Button
              variant="danger"
              onClick={() => {
                if (window.confirm(`Remove ${account.name}?`)) remove.mutate(account.id);
              }}
            >
              Remove
            </Button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li>
      <button
        type="button"
        onClick={() => {
          setEditing(true);
        }}
        aria-label={`${account.name}, ${formatYen(account.balance)}. Tap to change`}
        className="press row flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left hover:border-brand-500/50"
      >
        <span className="min-w-0">
          <span className="block truncate font-medium">{account.name}</span>
          <span className="block text-xs text-muted">
            {KIND_LABEL[account.kind]} · updated {dayLabel(account.updatedAt.slice(0, 10))}
          </span>
        </span>
        <span className="num text-base font-medium">{formatYen(account.balance)}</span>
      </button>
    </li>
  );
}

function AddAccountForm({ onDone }: { onDone: () => void }) {
  const create = useCreateAccount();
  const [error, setError] = useState<string | null>(null);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const balance = parseYen(formString(data, "balance") || "0");
    const name = formString(data, "name").trim();
    if (name === "" || balance === null) {
      setError("Give it a name and a balance in yen");
      return;
    }
    create.mutate(
      { name, balance, kind: formString(data, "kind") as AccountKind },
      {
        onSuccess: onDone,
        onError: () => {
          setError("Could not save");
        },
      },
    );
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label="Add an account"
      className="row flex flex-col gap-3 p-3"
    >
      <FormField id="acc-new-name" name="name" label="Name" placeholder="Yokohama Bank" />
      <label htmlFor="acc-new-kind" className="flex flex-col gap-1 text-sm text-muted">
        Type
        <select
          id="acc-new-kind"
          name="kind"
          className="min-h-10 rounded-[10px] border border-[#e0e4e0] bg-surface px-3 text-base text-ink"
        >
          {ACCOUNT_KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </select>
      </label>
      <FormField id="acc-new-balance" name="balance" label="Balance now (¥)" inputMode="numeric" />
      {error && <ErrorMessage message={error} />}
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

/** The number to keep an eye on: everything you have, big, with each account under it. */
const BalanceHero = memo(({ total, accounts }: { total: number; accounts: Account[] }) => {
  const [adding, setAdding] = useState(false);
  return (
    <section aria-label="What you have" className="card flex flex-col gap-5 p-5 md:p-6">
      <div>
        <p className="eyebrow">What you have</p>
        <p
          className="mt-1 num text-[2.5rem] leading-none font-medium sm:text-6xl"
          data-testid="total-balance"
        >
          {formatYen(total)}
        </p>
      </div>
      {accounts.length === 0 && !adding && (
        <p className="text-sm text-muted">
          Add your bank, savings or cash and type in what is in each. It only changes when you
          change it.
        </p>
      )}
      {accounts.length > 0 && (
        <ul className="flex flex-col gap-2">
          {accounts.map((a) => (
            <AccountRow key={a.id} account={a} />
          ))}
        </ul>
      )}
      {adding ? (
        <AddAccountForm
          onDone={() => {
            setAdding(false);
          }}
        />
      ) : (
        <div>
          <Button
            variant="secondary"
            onClick={() => {
              setAdding(true);
            }}
          >
            Add an account
          </Button>
        </div>
      )}
    </section>
  );
});
export { BalanceHero };
