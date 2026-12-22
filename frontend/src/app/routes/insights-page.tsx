import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { useOverview } from "@/features/finance/api/finance-queries";
import { InsightsView } from "@/features/finance/components/insights-view";
import { MonthSwitcher } from "@/features/finance/components/month-switcher";
import { useMonth } from "@/hooks/use-month";

export function InsightsPage() {
  const [month, setMonth] = useMonth();
  const { data, isPending, isError, isPlaceholderData } = useOverview(month);
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl font-semibold tracking-tight">Insights</h2>
      <MonthSwitcher month={month} onChange={setMonth} />
      {isPending ? (
        <Spinner />
      ) : isError ? (
        <ErrorMessage message="Could not load your insights" />
      ) : (
        <div
          className={`transition-opacity ${isPlaceholderData ? "opacity-60" : ""}`}
          aria-busy={isPlaceholderData}
        >
          <InsightsView overview={data} />
        </div>
      )}
    </div>
  );
}
