import { useQueryClient } from "@tanstack/react-query";

import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { accountKeys, useSummary } from "@/features/accounts/api/account-queries";
import { BillsView } from "@/features/bills/components/bills-view";
import { useCategories } from "@/features/categories/api/category-queries";

/** Composes accounts + categories into bills; paying changes balances, so refresh those after. */
export function BillsPage() {
  const queryClient = useQueryClient();
  const summary = useSummary();
  const categories = useCategories();

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Bills</h2>
      {summary.isPending || categories.isPending ? (
        <Spinner />
      ) : summary.isError || categories.isError ? (
        <ErrorMessage message="Could not load your accounts and categories" />
      ) : (
        <BillsView
          categories={categories.data}
          accounts={summary.data.accounts}
          onPaid={() => {
            void queryClient.invalidateQueries({ queryKey: accountKeys.all });
          }}
        />
      )}
    </div>
  );
}
