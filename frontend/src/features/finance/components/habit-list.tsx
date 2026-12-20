import { categoryOf, type CategoryTotal } from "@template/shared";

import { formatYen } from "@/lib/money";

/** Bars for a list of categories. Width is relative to the biggest, so the worst one stands out. */
export function CategoryBars({
  items,
  tone = "bg-spend",
  total,
}: {
  items: CategoryTotal[];
  tone?: string;
  /** When given, each row also shows its share of this total. */
  total?: number;
}) {
  const max = Math.max(1, ...items.map((i) => i.amount));
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => {
        const c = categoryOf(item.category);
        return (
          <li key={item.category} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="truncate">
                <span aria-hidden="true">{c.emoji} </span>
                {c.label}
                <span className="text-xs text-muted">
                  {" "}
                  · {item.count} {item.count === 1 ? "time" : "times"}
                </span>
              </span>
              <span className="font-semibold tabular-nums">
                {formatYen(item.amount)}
                {total ? (
                  <span className="text-xs font-normal text-muted">
                    {" "}
                    {String(Math.round((item.amount / total) * 100))}%
                  </span>
                ) : null}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-page" role="presentation">
              <div
                className={`h-full rounded-full ${tone}`}
                style={{ width: `${String((item.amount / max) * 100)}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
