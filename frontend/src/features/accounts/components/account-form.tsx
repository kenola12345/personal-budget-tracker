import {
  ACCOUNT_KINDS,
  type AccountGroup,
  type AccountKind,
  createAccountSchema,
  CURRENCY_CODES,
  type CurrencyCode,
} from "@template/shared";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { FormField } from "@/components/ui/form-field";
import { ApiError } from "@/lib/api-client";
import { formString } from "@/lib/form";
import { parseAmount } from "@/lib/money";

import { useCreateAccount } from "../api/account-queries";

const KIND_LABEL: Record<AccountKind, string> = {
  BANK: "Bank account",
  EMONEY: "E-money / wallet",
  CASH: "Cash",
  CREDIT_CARD: "Credit card",
  SAVINGS: "Savings / other",
  OTHER: "Other",
};

const KIND_ICON: Record<AccountKind, string> = {
  BANK: "🏦",
  EMONEY: "📱",
  CASH: "👛",
  CREDIT_CARD: "💳",
  SAVINGS: "🐷",
  OTHER: "📦",
};

type Props = { mainCurrency: CurrencyCode; groups: AccountGroup[]; onDone: () => void };

const selectClass = "rounded-lg border border-line bg-surface px-3 py-2 text-sm";

/** Add an account in any currency; the currency defaults to the main currency. */
export function AccountForm({ mainCurrency, groups, onDone }: Props) {
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const create = useCreateAccount();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => formString(form, key);
    const kind = text("kind") as AccountKind;
    const currency = text("currency") as CurrencyCode;

    const balanceText = text("initialBalance").trim();
    let initialBalance: number | undefined;
    if (balanceText) {
      const entered = parseAmount(balanceText, currency);
      if (entered === null) {
        setErrors({ initialBalance: `Enter a valid amount in ${currency}` });
        return;
      }
      initialBalance = kind === "CREDIT_CARD" ? -Math.abs(entered) : entered;
    }

    const parsed = createAccountSchema.safeParse({
      kind,
      name: text("name"),
      currency,
      customKindLabel: text("customKindLabel").trim() || undefined,
      institution: text("institution").trim() || undefined,
      groupId: text("groupId") || undefined,
      icon: KIND_ICON[kind],
      initialBalance,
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
        setFormError(err instanceof ApiError ? err.message : "Could not add the account");
      },
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4"
      noValidate
    >
      <h3 className="font-semibold">Add an account</h3>
      <FormField id="name" name="name" label="Name" error={errors.name} placeholder="PayPay" />
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="kind" className="text-sm font-medium">
            Kind
          </label>
          <select id="kind" name="kind" className={selectClass} defaultValue="BANK">
            {ACCOUNT_KINDS.map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="currency" className="text-sm font-medium">
            Currency
          </label>
          <select id="currency" name="currency" className={selectClass} defaultValue={mainCurrency}>
            {CURRENCY_CODES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>
      <FormField
        id="initialBalance"
        name="initialBalance"
        label="Current balance (amount owed for cards)"
        inputMode="decimal"
        error={errors.initialBalance}
      />
      <FormField id="institution" name="institution" label="Institution (optional)" />
      <FormField
        id="customKindLabel"
        name="customKindLabel"
        label="Your own kind name (optional)"
        placeholder="Crypto, Points…"
      />
      {groups.length > 0 && (
        <div className="flex flex-col gap-1">
          <label htmlFor="groupId" className="text-sm font-medium">
            Group
          </label>
          <select id="groupId" name="groupId" className={selectClass} defaultValue="">
            <option value="">No group</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {formError && <ErrorMessage message={formError} />}
      <div className="flex gap-2">
        <Button type="submit" disabled={create.isPending}>
          Add account
        </Button>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
