import type { Category, CurrencyCode, WidgetItem, WidgetType } from "@template/shared";

import { useSummary } from "@/features/accounts/api/account-queries";
import {
  AccountBalanceWidget,
  AllBalancesWidget,
  NetWorthWidget,
} from "@/features/accounts/components/account-widgets";
import { useMe } from "@/features/auth/api/auth-queries";
import { OwedThisMonthWidget } from "@/features/bills/components/bill-widgets";
import { BudgetsWidget } from "@/features/budgets/components/budget-widgets";
import { useCategories } from "@/features/categories/api/category-queries";
import {
  HistoryTrendWidget,
  IncomeVsExpensesWidget,
  MonthForecastWidget,
  SpendingByCategoryWidget,
  type TrendMetric,
} from "@/features/reports/components/report-widgets";
import { SubscriptionsWidget } from "@/features/subscriptions/components/subscription-widgets";
import type { WidgetDefinition } from "@/features/widgets/types/widget-definition";

import { NextPaymentsWidget } from "./widgets/next-payments-widget";
import { QuickActionsWidget } from "./widgets/quick-actions-widget";

// The only place that combines components from several features (see docs/ARCHITECTURE.md).
// The widgets feature itself only knows grid positions and sizes.

const ALL = ["small", "medium", "large"] as const;

function useMainCurrency(): CurrencyCode {
  return useMe().user?.mainCurrency ?? "JPY";
}

function SpendingWidget({ size }: { size: "small" | "medium" | "large" }) {
  const currency = useMainCurrency();
  const categories = useCategories();
  const list: Category[] = categories.data ?? [];
  return <SpendingByCategoryWidget size={size} currency={currency} categories={list} />;
}

function OwedWidget({ size }: { size: "small" | "medium" | "large" }) {
  const categories = useCategories();
  return <OwedThisMonthWidget size={size} categories={categories.data ?? []} />;
}

function IncomeWidget({ size }: { size: "small" | "medium" | "large" }) {
  return <IncomeVsExpensesWidget size={size} currency={useMainCurrency()} />;
}

function ForecastWidget({ size }: { size: "small" | "medium" | "large" }) {
  return <MonthForecastWidget size={size} currency={useMainCurrency()} />;
}

const TREND_METRICS: TrendMetric[] = ["spending", "owed", "networth"];
const trendMetric = (settings: Record<string, string | number>): TrendMetric =>
  TREND_METRICS.find((m) => m === settings.metric) ?? "spending";

function TrendWidget({
  size,
  metric,
}: {
  size: "small" | "medium" | "large";
  metric: TrendMetric;
}) {
  return <HistoryTrendWidget size={size} currency={useMainCurrency()} metric={metric} />;
}

/** Settings editor for "History trend": which number to follow. */
function MetricPicker({
  settings,
  onChange,
}: {
  settings: Record<string, string | number>;
  onChange: (settings: Record<string, string | number>) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs">
      Track
      <select
        value={trendMetric(settings)}
        onChange={(e) => {
          onChange({ ...settings, metric: e.target.value });
        }}
        className="rounded-full border border-line bg-white/80 px-3 py-1.5 text-sm"
      >
        <option value="spending">Spending</option>
        <option value="owed">Billed to cards</option>
        <option value="networth">Net worth</option>
      </select>
    </label>
  );
}

/** Settings editor for "Account balance": pick which account to show. */
function AccountPicker({
  settings,
  onChange,
}: {
  settings: Record<string, string | number>;
  onChange: (settings: Record<string, string | number>) => void;
}) {
  const { data } = useSummary();
  return (
    <label className="flex flex-col gap-1 text-xs">
      Account
      <select
        value={String(settings.accountId ?? "")}
        onChange={(e) => {
          onChange({ ...settings, accountId: e.target.value });
        }}
        className="rounded-lg border border-line bg-surface px-2 py-1.5 text-sm"
      >
        <option value="">Choose…</option>
        {(data?.accounts ?? [])
          .filter((a) => !a.archived)
          .map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
      </select>
    </label>
  );
}

export const WIDGETS: Record<WidgetType, WidgetDefinition> = {
  "net-worth": {
    type: "net-worth",
    tint: "savings",
    href: "/balances",
    title: "Net worth",
    description: "Everything you have minus what you owe, split by account kind.",
    sizes: ALL,
    defaultSize: "small",
    render: ({ size }) => <NetWorthWidget size={size} />,
  },
  "account-balance": {
    type: "account-balance",
    tint: "savings",
    href: "/balances",
    title: "Account balance",
    description: "One account of your choice, with its recent history.",
    sizes: ALL,
    defaultSize: "medium",
    render: ({ size, settings }) => (
      <AccountBalanceWidget size={size} accountId={String(settings.accountId ?? "")} />
    ),
    SettingsEditor: AccountPicker,
  },
  "all-balances": {
    type: "all-balances",
    tint: "savings",
    href: "/balances",
    title: "All balances",
    description: "Every bank, wallet and cash balance.",
    sizes: ALL,
    defaultSize: "medium",
    render: ({ size }) => <AllBalancesWidget size={size} />,
  },
  "owed-this-month": {
    type: "owed-this-month",
    tint: "owed",
    href: "/transactions",
    title: "Owed this month",
    description: "Unpaid card bills, split by category.",
    sizes: ALL,
    defaultSize: "small",
    render: ({ size }) => <OwedWidget size={size} />,
  },
  "next-payments": {
    type: "next-payments",
    tint: "fixed",
    href: "/transactions",
    title: "Next payments",
    description: "Bills and recurring payments, soonest first.",
    sizes: ALL,
    defaultSize: "medium",
    render: ({ size }) => <NextPaymentsWidget size={size} />,
  },
  "spending-by-category": {
    type: "spending-by-category",
    tint: "expense",
    href: "/history",
    title: "Spending by category",
    description: "Where this month's money went.",
    sizes: ALL,
    defaultSize: "medium",
    render: ({ size }) => <SpendingWidget size={size} />,
  },
  "income-vs-expenses": {
    type: "income-vs-expenses",
    tint: "income",
    href: "/history?metric=spending",
    title: "Income vs expenses",
    description: "Net this month, and the last 6 months side by side.",
    sizes: ALL,
    defaultSize: "medium",
    render: ({ size }) => <IncomeWidget size={size} />,
  },
  "month-forecast": {
    type: "month-forecast",
    tint: "savings",
    href: "/history",
    title: "Left to spend",
    description:
      "What you can still spend this month from your income, after rent, card bills and what you want to save.",
    sizes: ALL,
    defaultSize: "medium",
    render: ({ size }) => <ForecastWidget size={size} />,
  },
  budgets: {
    type: "budgets",
    tint: "income",
    href: "/budgets",
    title: "Budgets",
    description: "Your monthly limits as bars: green, amber near the limit, red when over.",
    sizes: ALL,
    defaultSize: "medium",
    render: ({ size }) => <BudgetsWidget size={size} />,
  },
  subscriptions: {
    type: "subscriptions",
    tint: "fixed",
    href: "/subscriptions",
    title: "Subscriptions",
    description: "What you pay every month for Netflix, Spotify and the like.",
    sizes: ALL,
    defaultSize: "small",
    render: ({ size }) => <SubscriptionsWidget size={size} />,
  },
  "history-trend": {
    type: "history-trend",
    tint: "brand",
    href: "/history",
    title: "History",
    description: "A line of your spending, card bills or net worth, month by month.",
    sizes: ALL,
    defaultSize: "medium",
    render: ({ size, settings }) => <TrendWidget size={size} metric={trendMetric(settings)} />,
    SettingsEditor: MetricPicker,
  },
  "quick-actions": {
    type: "quick-actions",
    tint: "brand",
    title: "Quick actions",
    description: "Paste a statement, add a transaction, update a balance.",
    sizes: ["medium", "large"],
    defaultSize: "medium",
    render: () => <QuickActionsWidget />,
  },
};

/**
 * What a new user sees. The manifesto also lists Budgets and Cash-flow forecast here; they arrive
 * with Phase 6 and join this list then.
 */
export const DEFAULT_ITEMS: WidgetItem[] = [
  { id: "default-forecast", type: "month-forecast", size: "medium", settings: {} },
  { id: "default-history", type: "history-trend", size: "medium", settings: {} },
  { id: "default-budgets", type: "budgets", size: "medium", settings: {} },
  { id: "default-owed", type: "owed-this-month", size: "small", settings: {} },
  { id: "default-net-worth", type: "net-worth", size: "small", settings: {} },
  { id: "default-next", type: "next-payments", size: "medium", settings: {} },
  { id: "default-spending", type: "spending-by-category", size: "medium", settings: {} },
];
