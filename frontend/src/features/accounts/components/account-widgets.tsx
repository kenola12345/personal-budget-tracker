/* eslint-disable @typescript-eslint/no-deprecated -- router viewTransition prop drives the page animation */
import type { Account, AccountKind, CurrencyCode, WidgetSize } from "@template/shared";
import { Link } from "react-router";

import { Sparkline } from "@/components/charts/sparkline";
import { WidgetMessage } from "@/components/ui/widget-message";
import { formatMoney } from "@/lib/money";

import { useBalanceHistory, useSummary } from "../api/account-queries";

const Chip = ({ code }: { code: string }) => (
  <span className="ml-1 rounded bg-page px-1 text-xs font-medium text-muted">{code}</span>
);

const KIND_LABEL: Record<AccountKind, string> = {
  BANK: "Banks",
  EMONEY: "E-money",
  CASH: "Cash",
  CREDIT_CARD: "Cards (owed)",
  SAVINGS: "Savings",
  OTHER: "Other",
};
const ROWS: Record<WidgetSize, number> = { small: 2, medium: 4, large: 6 };

/** Net worth split by kind of account. Each row opens Balances filtered to that kind. */
function KindRows({
  accounts,
  currency,
  limit,
}: {
  accounts: Account[];
  currency: CurrencyCode;
  limit: number;
}) {
  const totals = new Map<AccountKind, number>();
  for (const a of accounts) {
    if (a.archived || !a.includeInTotal || a.currency !== currency || a.balance === null) continue;
    totals.set(a.kind, (totals.get(a.kind) ?? 0) + a.balance);
  }
  const rows = [...totals.entries()]
    .sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]))
    .slice(0, limit);
  return (
    <ul aria-label="Net worth by kind" className="mt-1 flex flex-col gap-1">
      {rows.map(([kind, amount]) => (
        <li key={kind}>
          <Link
            to={`/balances?kind=${kind}`}
            viewTransition
            aria-label={`${KIND_LABEL[kind]} ${formatMoney(amount, currency)}`}
            className="pointer-events-auto relative z-20 flex items-center justify-between gap-2 rounded-full bg-white/70 px-3 py-1 text-xs hover:bg-white"
          >
            <span>{KIND_LABEL[kind]}</span>
            <span className={`tabular-nums ${amount < 0 ? "text-owed" : "text-savings"}`}>
              {formatMoney(amount, currency)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Net worth: one total per currency (never converted), with the main currency split by account kind. */
export function NetWorthWidget({ size }: { size: WidgetSize }) {
  const { data, isPending, isError } = useSummary();
  if (isPending) return <WidgetMessage kind="loading">Loading…</WidgetMessage>;
  if (isError) return <WidgetMessage kind="error">Could not load balances</WidgetMessage>;
  const [main, ...others] = data.totals;
  if (!main) return <WidgetMessage kind="empty">No accounts yet</WidgetMessage>;
  return (
    <div className="flex flex-col gap-1">
      <p
        className={`${size === "small" ? "text-xl" : "text-2xl"} font-bold text-savings tabular-nums`}
      >
        {formatMoney(main.amount, main.currency)}
      </p>
      {size !== "small" &&
        others.map((t) => (
          <p key={t.currency} className="text-lg font-semibold text-savings tabular-nums">
            {formatMoney(t.amount, t.currency)}
            <Chip code={t.currency} />
          </p>
        ))}
      <KindRows accounts={data.accounts} currency={main.currency} limit={ROWS[size]} />
      <Link
        to="/history?metric=networth"
        viewTransition
        className="pointer-events-auto relative z-20 mt-1 self-start text-xs font-medium text-brand-600 underline-offset-2 hover:underline"
      >
        Monthly history →
      </Link>
    </div>
  );
}

/** One chosen account: its balance, and (bigger) its recent history. */
export function AccountBalanceWidget({ size, accountId }: { size: WidgetSize; accountId: string }) {
  const summary = useSummary();
  const history = useBalanceHistory(accountId, size !== "small" && accountId !== "");
  if (accountId === "")
    return <WidgetMessage kind="empty">Choose an account in the widget settings</WidgetMessage>;
  if (summary.isPending) return <WidgetMessage kind="loading">Loading…</WidgetMessage>;
  if (summary.isError) return <WidgetMessage kind="error">Could not load balances</WidgetMessage>;
  const account = summary.data.accounts.find((a) => a.id === accountId);
  if (!account) return <WidgetMessage kind="empty">This account no longer exists</WidgetMessage>;

  const snapshots = history.data ? [...history.data].reverse() : [];
  return (
    <div className="flex flex-col gap-1">
      <p className="truncate text-sm">{account.name}</p>
      <p
        className={`${size === "small" ? "text-xl" : "text-2xl"} font-bold text-savings tabular-nums`}
      >
        {account.balance === null ? "—" : formatMoney(account.balance, account.currency)}
        <Chip code={account.currency} />
      </p>
      {size !== "small" && (
        <Sparkline values={snapshots.map((s) => s.amount)} className="text-savings" />
      )}
      {size === "large" && (
        <ul className="mt-1 flex flex-col gap-0.5 text-xs text-muted tabular-nums">
          {[...snapshots]
            .reverse()
            .slice(0, 6)
            .map((s) => (
              <li key={s.id} className="flex justify-between">
                <span>{s.takenAt.slice(0, 10)}</span>
                <span>{formatMoney(s.amount, account.currency)}</span>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}

const LIMIT: Record<WidgetSize, number> = { small: 3, medium: 5, large: 50 };

/** Every place money sits: top 3, then more, then all by group. */
export function AllBalancesWidget({ size }: { size: WidgetSize }) {
  const { data, isPending, isError } = useSummary();
  if (isPending) return <WidgetMessage kind="loading">Loading…</WidgetMessage>;
  if (isError) return <WidgetMessage kind="error">Could not load balances</WidgetMessage>;
  const accounts = data.accounts.filter((a) => !a.archived && a.includeInTotal);
  if (accounts.length === 0) return <WidgetMessage kind="empty">No accounts yet</WidgetMessage>;

  const row = (a: Account) => (
    <li key={a.id} className="flex items-center justify-between gap-2 text-sm">
      <span className="truncate">
        <span aria-hidden="true" className="mr-1">
          {a.icon}
        </span>
        {a.name}
      </span>
      <span className="text-savings tabular-nums">
        {a.balance === null ? "—" : formatMoney(a.balance, a.currency)}
      </span>
    </li>
  );

  if (size !== "large") {
    return <ul className="flex flex-col gap-1">{accounts.slice(0, LIMIT[size]).map(row)}</ul>;
  }
  const groups = [
    ...data.groups.map((g) => ({
      name: g.name,
      items: accounts.filter((a) => a.groupId === g.id),
    })),
    { name: data.groups.length > 0 ? "No group" : "", items: accounts.filter((a) => !a.groupId) },
  ].filter((g) => g.items.length > 0);
  return (
    <div className="flex flex-col gap-2">
      {groups.map((g) => (
        <div key={g.name || "all"}>
          {g.name && <p className="text-xs font-medium text-muted">{g.name}</p>}
          <ul className="flex flex-col gap-1">{g.items.map(row)}</ul>
        </div>
      ))}
    </div>
  );
}
