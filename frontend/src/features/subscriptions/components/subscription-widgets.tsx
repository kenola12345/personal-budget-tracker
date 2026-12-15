import { WidgetMessage } from "@/components/ui/widget-message";
import { formatMoney } from "@/lib/money";

import { useSubscriptions } from "../api/subscription-queries";

/** Monthly total of confirmed subscriptions, with the biggest ones listed. */
export function SubscriptionsWidget({ size }: { size: "small" | "medium" | "large" }) {
  const { data, isPending, isError } = useSubscriptions();
  if (isPending) return <WidgetMessage kind="loading">Loading…</WidgetMessage>;
  if (isError) return <WidgetMessage kind="error">Could not load subscriptions</WidgetMessage>;
  const confirmed = data.items.filter((s) => s.status === "CONFIRMED");
  const suggested = data.items.filter((s) => s.status === "SUGGESTED").length;
  const total = data.confirmed[0];
  if (confirmed.length === 0) {
    return (
      <WidgetMessage kind="empty">
        {suggested > 0 ? `${String(suggested)} to review` : "No subscriptions yet"}
      </WidgetMessage>
    );
  }
  const shown = confirmed.slice(0, size === "small" ? 0 : size === "medium" ? 3 : 6);
  return (
    <div className="flex flex-col gap-2">
      {total && (
        <p className="text-2xl font-bold text-fixed tabular-nums">
          {formatMoney(total.monthly, total.currency)}
          <span className="ml-1 text-xs font-medium text-muted">/ month</span>
        </p>
      )}
      {shown.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm">
          {shown.map((s) => (
            <li key={s.key} className="flex justify-between gap-2">
              <span className="truncate">{s.name}</span>
              <span className="tabular-nums">{formatMoney(s.amount, s.currency)}</span>
            </li>
          ))}
        </ul>
      )}
      {suggested > 0 && <p className="text-xs text-muted">{suggested} more to review</p>}
    </div>
  );
}
