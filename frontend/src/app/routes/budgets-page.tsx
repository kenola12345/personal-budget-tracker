import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { useMe } from "@/features/auth/api/auth-queries";
import { BudgetsView } from "@/features/budgets/components/budgets-view";
import { useCategories } from "@/features/categories/api/category-queries";

export function BudgetsPage() {
  const { user } = useMe();
  const categories = useCategories();
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Budgets</h2>
      {categories.isPending ? (
        <Spinner />
      ) : categories.isError ? (
        <ErrorMessage message="Could not load your categories" />
      ) : (
        <BudgetsView categories={categories.data} currency={user?.mainCurrency ?? "JPY"} />
      )}
    </div>
  );
}
