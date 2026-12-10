import { useSearchParams } from "react-router";

import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { useSummary } from "@/features/accounts/api/account-queries";
import { useMe } from "@/features/auth/api/auth-queries";
import { useCategories } from "@/features/categories/api/category-queries";
import { StatementsView } from "@/features/statements/components/statements-view";
import { TransactionsView } from "@/features/transactions/components/transactions-view";

/** Features can't import each other, so this page fetches accounts + categories and passes them down. */
export function TransactionsPage() {
  const { user } = useMe();
  const summary = useSummary();
  const categories = useCategories();
  const [params, setParams] = useSearchParams();

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Transactions</h2>
      {summary.isPending || categories.isPending ? (
        <Spinner />
      ) : summary.isError || categories.isError ? (
        <ErrorMessage message="Could not load your accounts and categories" />
      ) : (
        <div className="flex flex-col gap-8">
          <StatementsView
            categories={categories.data}
            focusCategory={params.get("category")}
            onFocusDone={() => {
              setParams({});
            }}
          />
          <section aria-label="All transactions" className="flex flex-col gap-3">
            <h3 className="px-1 text-sm font-semibold text-muted">All transactions</h3>
            <TransactionsView
              accounts={summary.data.accounts
                .filter((a) => !a.archived)
                .map((a) => ({ id: a.id, name: a.name, currency: a.currency }))}
              categories={categories.data}
              mainCurrency={user?.mainCurrency ?? "JPY"}
            />
          </section>
        </div>
      )}
    </div>
  );
}
