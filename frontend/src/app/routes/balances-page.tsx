import { ACCOUNT_KINDS, type AccountKind } from "@template/shared";
import { useSearchParams } from "react-router";

import { BalancesView } from "@/features/accounts/components/balances-view";
import { useMe } from "@/features/auth/api/auth-queries";

/** Page = layout only. It hands the user's main currency to the feature (features can't import each other). */
export function BalancesPage() {
  const { user } = useMe();
  const [params, setParams] = useSearchParams();
  // `?kind=BANK` comes from the Net worth widget's categories.
  const kind = ACCOUNT_KINDS.find((k): k is AccountKind => k === params.get("kind"));
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Balances</h2>
      <BalancesView
        mainCurrency={user?.mainCurrency ?? "JPY"}
        kind={kind}
        onClearKind={() => {
          setParams({});
        }}
      />
    </div>
  );
}
