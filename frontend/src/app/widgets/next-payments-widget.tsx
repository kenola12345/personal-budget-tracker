import type { CurrencyCode, WidgetSize } from "@template/shared";

import { WidgetMessage } from "@/components/ui/widget-message";
import { useBills } from "@/features/bills/api/bill-queries";
import { useRecurring } from "@/features/recurring/api/recurring-queries";
import { formatMoney } from "@/lib/money";

type Entry = {
  key: string;
  label: string;
  date: string;
  amount: number;
  currency: CurrencyCode;
  kind: "bill" | "recurring";
};

const COUNT: Record<WidgetSize, number> = { small: 1, medium: 4, large: 8 };

/** What leaves your accounts next: unpaid card bills and recurring payments, soonest first. */
export function NextPaymentsWidget({ size }: { size: WidgetSize }) {
  const bills = useBills();
  const recurring = useRecurring();
  if (bills.isPending || recurring.isPending)
    return <WidgetMessage kind="loading">Loading…</WidgetMessage>;
  if (bills.isError || recurring.isError)
    return <WidgetMessage kind="error">Could not load payments</WidgetMessage>;

  const entries: Entry[] = [
    ...bills.data
      .filter((b) => b.status !== "PAID")
      .map((b): Entry => ({
        key: `b-${b.id}`,
        label: b.accountName,
        date: b.paymentDate,
        amount: b.totalAmount,
        currency: b.currency,
        kind: "bill",
      })),
    ...recurring.data
      .flatMap((r) =>
        r.active && r.direction === "OUT" && r.nextDue ? [{ ...r, nextDue: r.nextDue }] : [],
      )
      .map((r): Entry => ({
        key: `r-${r.id}`,
        label: r.name,
        date: r.nextDue,
        amount: r.nextAmount ?? r.amount,
        currency: r.currency,
        kind: "recurring",
      })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, COUNT[size]);

  if (entries.length === 0) return <WidgetMessage kind="empty">No upcoming payments</WidgetMessage>;
  return (
    <ul className="flex flex-col gap-1">
      {entries.map((e) => (
        <li key={e.key} className="flex items-center justify-between gap-2 text-sm">
          <span className="truncate">
            {e.label} <span className="text-xs text-muted">{e.date.slice(5)}</span>
          </span>
          <span className={`tabular-nums ${e.kind === "bill" ? "text-owed" : "text-fixed"}`}>
            {formatMoney(e.amount, e.currency)}
          </span>
        </li>
      ))}
    </ul>
  );
}
