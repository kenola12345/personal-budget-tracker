import type { Subscription, SubscriptionsOverview } from "@template/shared";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { formatMoney } from "@/lib/money";

import { useSetSubscriptionStatus, useSubscriptions } from "../api/subscription-queries";

function Totals({ data }: { data: SubscriptionsOverview }) {
  if (data.confirmed.length === 0) {
    return (
      <p className="text-sm text-muted">
        Confirm the ones you really pay for to see your monthly and yearly total.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1 text-center">
      {data.confirmed.map((t) => (
        <p key={t.currency}>
          <span className="text-3xl font-bold text-fixed tabular-nums">
            {formatMoney(t.monthly, t.currency)}
          </span>
          <span className="text-sm text-muted"> / month · </span>
          <span className="font-semibold tabular-nums">{formatMoney(t.yearly, t.currency)}</span>
          <span className="text-sm text-muted"> / year</span>
        </p>
      ))}
    </div>
  );
}

function Row({ sub }: { sub: Subscription }) {
  const set = useSetSubscriptionStatus();
  const act = (status: Parameters<typeof set.mutate>[0]["status"]) => {
    set.mutate({ key: sub.key, status });
  };
  return (
    <li
      className={`bubble flex flex-col gap-2 p-4 ${sub.status === "CANCELLED" ? "opacity-60" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{sub.name}</p>
          <p className="text-xs text-muted">
            {sub.accountName} · last {sub.lastChargedOn.slice(5)} · next {sub.nextExpected.slice(5)}
          </p>
        </div>
        <div className="text-right">
          <p className="font-semibold text-fixed tabular-nums">
            {formatMoney(sub.amount, sub.currency)}
          </p>
          {sub.previousAmount !== null && (
            <span className="rounded bg-owed/15 px-1.5 py-0.5 text-xs font-medium text-owed">
              was {formatMoney(sub.previousAmount, sub.currency)}
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {sub.status === "SUGGESTED" && (
          <>
            <Button
              onClick={() => {
                act("CONFIRMED");
              }}
            >
              Yes, it's a subscription
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                act("DISMISSED");
              }}
            >
              Not a subscription
            </Button>
          </>
        )}
        {sub.status === "CONFIRMED" && (
          <Button
            variant="secondary"
            onClick={() => {
              act("CANCELLED");
            }}
          >
            I cancelled it
          </Button>
        )}
        {sub.status === "CANCELLED" && (
          <Button
            variant="secondary"
            onClick={() => {
              act("CONFIRMED");
            }}
          >
            Active again
          </Button>
        )}
      </div>
    </li>
  );
}

/** Subscriptions found in your charges: confirm the real ones, dismiss the rest. */
export function SubscriptionsView() {
  const { data, isPending, isError } = useSubscriptions();
  if (isPending) return <Spinner />;
  if (isError) return <ErrorMessage message="Could not load your subscriptions" />;
  if (data.items.length === 0) {
    return (
      <p className="bubble p-6 text-center text-sm text-muted">
        Nothing yet. Subscriptions appear after you import a statement or add a few months of
        spending.
      </p>
    );
  }
  const group = (status: Subscription["status"]) => data.items.filter((s) => s.status === status);
  const sections: [string, Subscription["status"]][] = [
    ["Your subscriptions", "CONFIRMED"],
    ["Is this a subscription?", "SUGGESTED"],
    ["Cancelled", "CANCELLED"],
  ];
  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Totals" className="bubble p-6">
        <Totals data={data} />
      </section>
      {sections.map(([title, status]) =>
        group(status).length === 0 ? null : (
          <section key={status} aria-label={title} className="flex flex-col gap-2">
            <h3 className="px-1 text-sm font-semibold text-muted">{title}</h3>
            <ul className="flex flex-col gap-3">
              {group(status).map((s) => (
                <Row key={s.key} sub={s} />
              ))}
            </ul>
          </section>
        ),
      )}
    </div>
  );
}
