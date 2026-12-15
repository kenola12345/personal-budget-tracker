import LinearProgress from "@mui/material/LinearProgress";
import type { BudgetProgress } from "@template/shared";

import { formatMoney } from "@/lib/money";

const COLOR = { ok: "success", warn: "warning", over: "error" } as const;

/** One budget as a bar: green under 75%, amber from 75%, red over 100%. */
export function BudgetBar({
  budget,
  compact = false,
}: {
  budget: BudgetProgress;
  compact?: boolean;
}) {
  const name = budget.categoryName ?? "Everything";
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="truncate font-medium">{name}</span>
        <span className="text-muted tabular-nums">{String(budget.percent)}%</span>
      </div>
      <LinearProgress
        variant="determinate"
        value={Math.min(100, budget.percent)}
        color={COLOR[budget.state]}
        aria-label={`${name} budget used`}
        sx={{ height: compact ? 8 : 12, borderRadius: 999 }}
      />
      <p className={`text-xs ${budget.left < 0 ? "text-expense" : "text-muted"}`}>
        {budget.left < 0
          ? `${formatMoney(-budget.left, budget.currency)} over`
          : `${formatMoney(budget.left, budget.currency)} left`}
        {" · "}
        {String(budget.daysLeft)} {budget.daysLeft === 1 ? "day" : "days"} left
        {budget.carried > 0 &&
          ` · includes ${formatMoney(budget.carried, budget.currency)} carried over`}
      </p>
    </div>
  );
}
