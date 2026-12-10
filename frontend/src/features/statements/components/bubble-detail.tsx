import type { Category, CurrencyCode, Division } from "@template/shared";
import { type ReactNode, useState } from "react";

import { formatMoney } from "@/lib/money";

import { DivisionTree } from "./division-tree";

const FALLBACK_COLOR = "#94A3B8";

type Props = {
  total: number;
  currency: CurrencyCode;
  divisions: Division[];
  categories: Category[];
  /** Extra controls above the categories (e.g. the debit date). */
  children?: ReactNode;
  /** Start with this category (top-level key, "none" = uncategorised) picked. */
  initialSelected?: string | null;
};

/** Circle size in rem: the bigger the share of the total, the bigger the bubble. */
const circleSize = (share: number): number => 5 + 6 * Math.sqrt(share);

/**
 * What is inside an opened bubble: one small round bubble per category, sized by amount.
 * Tap one to focus it; the accordions below hold the detail for anyone who wants more.
 */
export function BubbleDetail({
  total,
  currency,
  divisions,
  categories,
  children,
  initialSelected = null,
}: Props) {
  const [selected, setSelected] = useState<string | null>(initialSelected);
  const find = (id: string | null) => categories.find((c) => c.id === id);
  const keyOf = (d: Division) => d.categoryId ?? "none";
  const shown = divisions.filter((d) => selected === null || keyOf(d) === selected);

  return (
    <div className="flex flex-col gap-4 px-5 pb-6">
      {children}
      {divisions.length === 0 ? (
        <p className="text-sm text-muted">Nothing in here yet.</p>
      ) : (
        <>
          <ul
            aria-label="Categories"
            className="flex flex-wrap items-center justify-center gap-3 py-2"
          >
            {divisions.map((d) => {
              const color = find(d.categoryId)?.color ?? FALLBACK_COLOR;
              const share = total > 0 ? Math.max(0, d.amount) / total : 0;
              const on = selected === keyOf(d);
              return (
                <li key={keyOf(d)}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setSelected(on ? null : keyOf(d));
                    }}
                    className="bubble bubble-round flex flex-col items-center justify-center gap-0.5 p-2 text-center transition-transform hover:scale-105"
                    style={{
                      width: `${String(circleSize(share))}rem`,
                      backgroundColor: `color-mix(in srgb, ${color} 28%, white)`,
                      outline: on ? `0.15rem solid ${color}` : undefined,
                    }}
                  >
                    <span className="max-w-full truncate text-xs font-semibold">
                      {find(d.categoryId)?.name ?? "Uncategorised"}
                    </span>
                    <span className="text-xs tabular-nums">{formatMoney(d.amount, currency)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <DivisionTree
            key={selected ?? "all"}
            divisions={shown}
            categories={categories}
            currency={currency}
            total={total}
            expanded={selected === null ? [] : [selected]}
          />
        </>
      )}
    </div>
  );
}
