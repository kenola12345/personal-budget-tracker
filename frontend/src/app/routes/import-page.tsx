import { useQueryClient } from "@tanstack/react-query";

import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { accountKeys, useSummary } from "@/features/accounts/api/account-queries";
import { useCategories } from "@/features/categories/api/category-queries";
import { ImportView } from "@/features/imports/components/import-view";
import { transactionKeys } from "@/features/transactions/api/transaction-queries";

/** Composes accounts + categories into the import feature, and refreshes their lists after a save. */
export function ImportPage() {
  const queryClient = useQueryClient();
  const summary = useSummary();
  const categories = useCategories();

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Import a statement</h2>
      {summary.isPending || categories.isPending ? (
        <Spinner />
      ) : summary.isError || categories.isError ? (
        <ErrorMessage message="Could not load your accounts and categories" />
      ) : (
        <ImportView
          accounts={summary.data.accounts.filter((a) => !a.archived)}
          categories={categories.data}
          onImported={() => {
            void queryClient.invalidateQueries({ queryKey: transactionKeys.all });
            void queryClient.invalidateQueries({ queryKey: accountKeys.all });
          }}
        />
      )}
    </div>
  );
}
