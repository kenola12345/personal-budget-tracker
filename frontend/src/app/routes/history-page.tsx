import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";

import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { useSummary } from "@/features/accounts/api/account-queries";
import { useMe } from "@/features/auth/api/auth-queries";
import { useCategories } from "@/features/categories/api/category-queries";
import { reportKeys } from "@/features/reports/api/report-queries";
import { ForecastCard } from "@/features/reports/components/forecast-card";
import { HistoryView, type Metric } from "@/features/reports/components/history-view";
import { statementKeys } from "@/features/statements/api/statement-queries";
import { PastSpendingForm } from "@/features/transactions/components/past-spending-form";

const METRICS: Metric[] = ["spending", "owed", "networth", "saved"];

/** Month-by-month tracker, plus a way to back-fill months from before you started. */
export function HistoryPage() {
  const { user } = useMe();
  const queryClient = useQueryClient();
  const summary = useSummary();
  const categories = useCategories();
  const [params] = useSearchParams();
  const metric = METRICS.find((m) => m === params.get("metric"));

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">History</h2>
      {summary.isPending || categories.isPending ? (
        <Spinner />
      ) : summary.isError || categories.isError ? (
        <ErrorMessage message="Could not load your accounts and categories" />
      ) : (
        <>
          <ForecastCard currency={user?.mainCurrency ?? "JPY"} />
          <HistoryView
            currency={user?.mainCurrency ?? "JPY"}
            categories={categories.data}
            {...(metric && { initialMetric: metric })}
            initialCategory={params.get("category")}
            addSlot={
              <PastSpendingForm
                accounts={summary.data.accounts
                  .filter((a) => !a.archived && a.kind !== "CREDIT_CARD")
                  .map((a) => ({ id: a.id, name: a.name, currency: a.currency }))}
                categories={categories.data}
                monthStartDay={user?.monthStartDay ?? 1}
                onAdded={() => {
                  void queryClient.invalidateQueries({ queryKey: reportKeys.all });
                  void queryClient.invalidateQueries({ queryKey: statementKeys.all });
                }}
              />
            }
          />
        </>
      )}
    </div>
  );
}
