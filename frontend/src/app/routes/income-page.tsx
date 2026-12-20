import { IncomeView } from "@/features/finance/components/income-view";
import { MonthSwitcher } from "@/features/finance/components/month-switcher";
import { useMonth } from "@/hooks/use-month";

export function IncomePage() {
  const [month, setMonth] = useMonth();
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl font-semibold tracking-tight">Income</h2>
      <MonthSwitcher month={month} onChange={setMonth} />
      <IncomeView month={month} />
    </div>
  );
}
