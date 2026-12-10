import type { Category, CurrencyCode, Statement } from "@template/shared";
import { useState } from "react";
import { Link } from "react-router";

import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { formatMoney } from "@/lib/money";

import { useStatements } from "../api/statement-queries";
import { MonthBubble, StatementBubble } from "./statement-bubble";

/** 11rem for tiny bubbles up to 16rem for the biggest: size tells you how much it is. */
const bubbleSize = (value: number, max: number): number => 11 + 5 * Math.sqrt(value / max);

/** A glassy orb with what is still to leave your bank, then floating bubbles for each statement. */
type Props = {
  categories: Category[];
  /** From the URL: a category picked in a home-screen widget ("none" = uncategorised). */
  focusCategory?: string | null | undefined;
  onFocusDone?: () => void;
};

export function StatementsView({ categories, focusCategory, onFocusDone }: Props) {
  const { data, isPending, isError } = useStatements();
  // Which bank's bubble is picked above the statements ("" = all banks).
  const [bank, setBank] = useState("");
  if (isPending) return <Spinner />;
  if (isError) return <ErrorMessage message="Could not load your statements" />;

  const owed = new Map<string, number>();
  for (const s of data.statements) {
    if (s.status !== "PAID") owed.set(s.currency, (owed.get(s.currency) ?? 0) + s.total);
  }
  const [first] = [...owed.entries()];
  // What is still to leave each bank: Yokohama vs PayPay and so on.
  const bankOf = (s: Statement) => ({
    key: `${s.bankAccountId ?? s.cards.map((c) => c.accountId).join("+")}|${s.currency}`,
    label: s.bankName ?? s.cards.map((c) => c.accountName).join(", "),
  });
  const banks = new Map<string, { label: string; currency: CurrencyCode; total: number }>();
  for (const s of data.statements) {
    if (s.status === "PAID") continue;
    const b = bankOf(s);
    const entry = banks.get(b.key) ?? { label: b.label, currency: s.currency, total: 0 };
    entry.total += s.total;
    banks.set(b.key, entry);
  }
  // Which unpaid statement to open for the picked category, and which top-level ball to select.
  const topKey = (id: string): string => {
    const direct = categories.find((c) => c.id === id);
    return direct?.parentId ?? id;
  };
  const focusKey = focusCategory ? topKey(focusCategory) : null;
  const focusKeyOf = focusKey;
  const focusStatement = focusKeyOf
    ? data.statements.find(
        (s) =>
          s.status !== "PAID" && s.divisions.some((d) => (d.categoryId ?? "none") === focusKeyOf),
      )
    : undefined;
  // Paid statements move to their own table page so the bubbles only show what is still coming.
  const upcoming = data.statements.filter(
    (s) => s.status !== "PAID" && (bank === "" || bankOf(s).key === bank),
  );
  const pastCount = data.statements.filter((s) => s.status === "PAID").length;
  const maxStatement = Math.max(1, ...upcoming.map((s) => s.total));
  const maxManual = Math.max(1, ...data.manual.map((g) => g.spent));

  if (data.statements.length === 0 && data.manual.length === 0) {
    return (
      <p className="bubble p-6 text-center text-sm text-muted">
        Nothing here yet. Import a card statement or add a transaction.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-label="Still to leave your bank"
        className="flex flex-col items-center gap-4 py-2"
      >
        <h2 className="text-center text-3xl font-bold text-owed tabular-nums">
          {first ? formatMoney(first[1], first[0] as CurrencyCode) : "—"}
          <span className="mt-1 block text-sm font-medium text-muted">
            {first ? "still to leave your bank" : "nothing owed"}
          </span>
        </h2>
        {banks.size > 1 && (
          <div className="flex flex-wrap justify-center gap-3" role="group" aria-label="By bank">
            {[...banks.entries()].map(([key, b]) => (
              <button
                key={key}
                type="button"
                aria-pressed={bank === key}
                onClick={() => {
                  setBank(bank === key ? "" : key);
                }}
                className={`bubble bubble-round flex size-28 flex-col items-center justify-center text-center text-xs transition-transform hover:scale-105 ${
                  bank === key ? "ring-2 ring-brand-600" : ""
                }`}
              >
                <span className="max-w-full truncate px-2 font-medium">{b.label}</span>
                <span className="text-base font-bold text-owed tabular-nums">
                  {formatMoney(b.total, b.currency)}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {(upcoming.length > 0 || pastCount > 0) && (
        <section aria-label="Statements" className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-semibold text-muted">Card statements</h3>
            {pastCount > 0 && (
              <Link to="/statements/past" className="text-sm font-medium text-brand-700">
                Show {pastCount} past {pastCount === 1 ? "statement" : "statements"} →
              </Link>
            )}
          </div>
          {upcoming.length === 0 && (
            <p className="px-1 text-sm text-muted">Nothing upcoming. Everything has been paid.</p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-6">
            {upcoming.map((s, i) => (
              <StatementBubble
                key={s.key}
                statement={s}
                index={i}
                categories={categories}
                size={bubbleSize(s.total, maxStatement)}
                focus={
                  focusKeyOf && s.key === focusStatement?.key
                    ? { initialSelected: focusKeyOf, onClosed: () => onFocusDone?.() }
                    : undefined
                }
              />
            ))}
          </div>
        </section>
      )}

      {data.manual.length > 0 && (
        <section aria-label="Everyday spending" className="flex flex-col gap-3">
          <h3 className="px-1 text-sm font-semibold text-muted">Everyday spending</h3>
          <div className="flex flex-wrap items-center justify-center gap-6">
            {data.manual.map((g, i) => (
              <MonthBubble
                key={g.key}
                group={g}
                index={i}
                categories={categories}
                size={bubbleSize(g.spent, maxManual)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
