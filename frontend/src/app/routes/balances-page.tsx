import { BalancesView } from "@/features/accounts/components/balances-view";
import { useMe } from "@/features/auth/api/auth-queries";

/** Page = layout only. It hands the user's main currency to the feature (features can't import each other). */
export function BalancesPage() {
  const { user } = useMe();
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Balances</h2>
      <BalancesView mainCurrency={user?.mainCurrency ?? "JPY"} />
    </div>
  );
}
