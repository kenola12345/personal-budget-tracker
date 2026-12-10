import { useMe } from "@/features/auth/api/auth-queries";
import { WidgetGrid } from "@/features/widgets/components/widget-grid";

import { DEFAULT_ITEMS, WIDGETS } from "../widget-registry";

/** The home screen. */
export function DashboardPage() {
  const { user } = useMe();
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Hello, {user?.name}</h2>
      <WidgetGrid page="dashboard" definitions={WIDGETS} defaultItems={DEFAULT_ITEMS} />
    </div>
  );
}
