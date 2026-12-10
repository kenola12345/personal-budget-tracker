/* eslint-disable @typescript-eslint/no-deprecated -- router viewTransition prop drives the page animation */
import type { Category, CurrencyCode, WidgetSize } from "@template/shared";
import { Link } from "react-router";

import { WidgetMessage } from "@/components/ui/widget-message";
import { formatMoney } from "@/lib/money";

import { useBills } from "../api/bill-queries";

const FALLBACK_COLOR = "#94A3B8";
const ROWS: Record<WidgetSize, number> = { small: 2, medium: 4, large: 6 };

/**
 * Unpaid card bills: the total owed, split by spending category. Each category opens the
 * statement bubble for it on the Transactions page.
 */
export function OwedThisMonthWidget({
  size,
  categories,
}: {
  size: WidgetSize;
  categories: Category[];
}) {
  const { data, isPending, isError } = useBills();
  if (isPending) return <WidgetMessage kind="loading">Loading…</WidgetMessage>;
  if (isError) return <WidgetMessage kind="error">Could not load bills</WidgetMessage>;
  const open = data.filter((b) => b.status !== "PAID");
  if (open.length === 0) return <WidgetMessage kind="empty">Nothing owed</WidgetMessage>;

  const totals = new Map<CurrencyCode, number>();
  for (const b of open) totals.set(b.currency, (totals.get(b.currency) ?? 0) + b.totalAmount);
  const [first, ...rest] = [...totals.entries()];
  if (!first) return null;
  const [currency, total] = first;

  // Roll subcategories up so each row is a top-level category, like the statement bubble.
  const top = (id: string | null) => categories.find((c) => c.id === id)?.parentId ?? id;
  const byCategory = new Map<string | null, number>();
  for (const b of open.filter((x) => x.currency === currency)) {
    for (const item of b.byCategory) {
      const key = top(item.key);
      byCategory.set(key, (byCategory.get(key) ?? 0) + item.amount);
    }
  }
  const rows = [...byCategory.entries()].sort((x, y) => y[1] - x[1]).slice(0, ROWS[size]);

  return (
    <div className="flex flex-col gap-1">
      <p
        className={`${size === "small" ? "text-xl" : "text-2xl"} font-bold text-owed tabular-nums`}
      >
        {formatMoney(total, currency)}
      </p>
      {size !== "small" &&
        rest.map(([c, amount]) => (
          <p key={c} className="text-lg font-semibold text-owed tabular-nums">
            {formatMoney(amount, c)}
          </p>
        ))}
      <ul aria-label="Owed by category" className="mt-1 flex flex-col gap-1">
        {rows.map(([key, amount]) => {
          const category = categories.find((c) => c.id === key);
          const name = category?.name ?? "Uncategorised";
          return (
            <li key={key ?? "none"}>
              <Link
                to={`/transactions?category=${key ?? "none"}`}
                viewTransition
                aria-label={`${name} ${formatMoney(amount, currency)}`}
                className="pointer-events-auto relative z-20 flex items-center justify-between gap-2 rounded-full bg-white/70 px-3 py-1 text-xs hover:bg-white"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: category?.color ?? FALLBACK_COLOR }}
                  />
                  <span className="truncate">{name}</span>
                </span>
                <span className="tabular-nums">{formatMoney(amount, currency)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link
        to="/history?metric=owed"
        viewTransition
        className="pointer-events-auto relative z-20 mt-1 self-start text-xs font-medium text-brand-600 underline-offset-2 hover:underline"
      >
        Monthly history →
      </Link>
    </div>
  );
}
