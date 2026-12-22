import { Link } from "react-router";

import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { useOverview } from "@/features/finance/api/finance-queries";
import { BalanceHero } from "@/features/finance/components/balance-hero";
import { CategoryBars } from "@/features/finance/components/habit-list";
import { MonthSummary } from "@/features/finance/components/month-summary";
import { MonthSwitcher } from "@/features/finance/components/month-switcher";
import { SpendingCalendar } from "@/features/finance/components/spending-calendar";
import { useMonth } from "@/hooks/use-month";

export function HomePage() {
  const [month, setMonth] = useMonth();
  const { data, isPending, isError, isPlaceholderData } = useOverview(month);

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      {isPending ? (
        <Spinner />
      ) : isError ? (
        <ErrorMessage message="Could not load your money" />
      ) : (
        <>
          <BalanceHero total={data.totalBalance} accounts={data.accounts} />
          <MonthSwitcher month={month} onChange={setMonth} />
          {/* Faded while these still show the previous month. */}
          <div
            className={`flex flex-col gap-4 transition-opacity md:gap-5 ${isPlaceholderData ? "opacity-60" : ""}`}
            aria-busy={isPlaceholderData}
          >
            <MonthSummary overview={data} />
            <SpendingCalendar overview={data} />
          </div>
          {data.habits.some((h) => h.amount > 0) && (
            <section aria-label="Habits to watch" className="card flex flex-col gap-4 p-5 md:p-6">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-semibold">Habits to watch</h3>
                <Link
                  to={`/insights?month=${month}`}
                  className="text-sm font-medium text-brand-700 underline-offset-4 hover:underline"
                >
                  See all
                </Link>
              </div>
              <CategoryBars
                items={data.habits.filter((h) => h.amount > 0).slice(0, 3)}
                tone="bg-warn"
              />
            </section>
          )}
        </>
      )}
    </div>
  );
}
