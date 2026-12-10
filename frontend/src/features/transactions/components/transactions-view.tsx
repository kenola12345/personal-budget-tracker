import type { Category, Transaction } from "@template/shared";
import { useState } from "react";

import { CategoryOptions } from "@/components/category-options";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { formatMoney } from "@/lib/money";

import { useDeleteTransaction, useTransactions } from "../api/transaction-queries";
import type { TransactionFilters } from "../api/transactions.api";
import { type AccountOption, TransactionForm } from "./transaction-form";

type Props = {
  accounts: AccountOption[];
  categories: Category[];
  mainCurrency: string;
};

const PAGE = 50;
const selectClass = "rounded-lg border border-line bg-surface px-3 py-2 text-sm";

/** Transaction list with filters, plus add / edit / delete. Money in = green, money out = coral. */
export function TransactionsView({ accounts, categories, mainCurrency }: Props) {
  const [filters, setFilters] = useState<TransactionFilters>({ limit: PAGE });
  const [mode, setMode] = useState<"list" | "add" | { edit: Transaction }>("list");
  const { data, isPending, isError } = useTransactions(filters);
  const remove = useDeleteTransaction();

  const categoryName = (id: string | null) => categories.find((c) => c.id === id);
  const accountName = (id: string) => accounts.find((a) => a.id === id)?.name ?? "";

  if (accounts.length === 0) {
    return (
      <p className="rounded-card border border-dashed border-line p-6 text-center text-sm text-muted">
        Add an account on the Balances page first, then record transactions here.
      </p>
    );
  }

  if (mode !== "list") {
    return (
      <TransactionForm
        accounts={accounts}
        categories={categories}
        transaction={mode === "add" ? undefined : mode.edit}
        onDone={() => {
          setMode("list");
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button
          onClick={() => {
            setMode("add");
          }}
        >
          Add transaction
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="f-account">
          Account
        </label>
        <select
          id="f-account"
          className={selectClass}
          value={filters.accountId ?? ""}
          onChange={(e) => {
            setFilters({ ...filters, accountId: e.target.value || undefined });
          }}
        >
          <option value="">All accounts</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="f-category">
          Category
        </label>
        <select
          id="f-category"
          className={selectClass}
          value={filters.categoryId ?? ""}
          onChange={(e) => {
            setFilters({ ...filters, categoryId: e.target.value || undefined });
          }}
        >
          <option value="">All categories</option>
          <optgroup label="Expenses">
            <CategoryOptions categories={categories} direction="OUT" />
          </optgroup>
          <optgroup label="Income">
            <CategoryOptions categories={categories} direction="IN" />
          </optgroup>
        </select>
        <label className="sr-only" htmlFor="f-tag">
          Tag
        </label>
        <input
          id="f-tag"
          placeholder="Tag"
          className="w-28 rounded-lg border border-line bg-surface px-3 py-2 text-sm"
          onChange={(e) => {
            setFilters({ ...filters, tag: e.target.value.replace(/^#/, "").trim() || undefined });
          }}
        />
      </div>

      {isPending ? (
        <Spinner />
      ) : isError ? (
        <ErrorMessage message="Could not load transactions" />
      ) : data.length === 0 ? (
        <p className="rounded-card border border-dashed border-line p-6 text-center text-sm text-muted">
          No transactions yet.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {data.map((t) => {
            const category = categoryName(t.categoryId);
            const isIn = t.direction === "IN";
            return (
              <li key={t.id} className="rounded-card border border-line bg-surface p-3">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: `${category?.color ?? "#64748B"}26` }}
                  >
                    {t.splits.length > 0 ? "✂️" : (category?.icon ?? "🏷️")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{t.merchant}</p>
                    <p className="text-xs text-muted">
                      {t.date} · {accountName(t.accountId)} ·{" "}
                      {t.splits.length > 0
                        ? `Split (${String(t.splits.length)})`
                        : (category?.name ?? "Uncategorised")}
                    </p>
                  </div>
                  <p
                    className={`text-base font-semibold tabular-nums ${isIn ? "text-income" : "text-expense"}`}
                  >
                    {isIn ? "+" : "−"}
                    {formatMoney(t.amount, t.currency)}
                    {t.currency !== mainCurrency && (
                      <span className="ml-1 rounded bg-page px-1 text-xs font-medium text-muted">
                        {t.currency}
                      </span>
                    )}
                  </p>
                </div>
                {t.tags.length > 0 && (
                  <p className="mt-1 pl-12 text-xs text-fixed">
                    {t.tags.map((tag) => `#${tag}`).join(" ")}
                  </p>
                )}
                <div className="mt-2 flex gap-2 pl-12">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setMode({ edit: t });
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => {
                      if (window.confirm(`Delete "${t.merchant}"?`)) remove.mutate(t.id);
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {data && data.length >= (filters.limit ?? PAGE) && (
        <div>
          <Button
            variant="secondary"
            onClick={() => {
              setFilters({ ...filters, limit: (filters.limit ?? PAGE) + PAGE });
            }}
          >
            Show more
          </Button>
        </div>
      )}
    </div>
  );
}
