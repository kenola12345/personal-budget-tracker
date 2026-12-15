import { WidgetMessage } from "@/components/ui/widget-message";

import { useBudgets } from "../api/budget-queries";
import { BudgetBar } from "./budget-bar";

const COUNT = { small: 1, medium: 3, large: 6 } as const;

/** The fullest budgets of the month as bars. */
export function BudgetsWidget({ size }: { size: "small" | "medium" | "large" }) {
  const { data, isPending, isError } = useBudgets();
  if (isPending) return <WidgetMessage kind="loading">Loading…</WidgetMessage>;
  if (isError) return <WidgetMessage kind="error">Could not load budgets</WidgetMessage>;
  if (data.budgets.length === 0) {
    return <WidgetMessage kind="empty">No budgets yet. Tap to set one.</WidgetMessage>;
  }
  return (
    <div className="flex flex-col gap-3">
      {data.budgets.slice(0, COUNT[size]).map((b) => (
        <BudgetBar key={b.id} budget={b} compact />
      ))}
    </div>
  );
}
