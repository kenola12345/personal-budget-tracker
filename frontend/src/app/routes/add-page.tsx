import { useState } from "react";

import { ExpenseForm } from "@/features/finance/components/expense-form";
import { IncomeForm } from "@/features/finance/components/income-form";
import { PasteImport } from "@/features/finance/components/paste-import";

const TABS = [
  { key: "paste", label: "Paste statement" },
  { key: "spending", label: "Spending" },
  { key: "income", label: "Income" },
] as const;

export function AddPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("paste");
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl font-semibold tracking-tight">Add</h2>
      <div
        role="tablist"
        aria-label="What to add"
        className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-surface p-1"
      >
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => {
              setTab(t.key);
            }}
            className={`press min-h-10 rounded-lg px-1 text-[0.8125rem] font-medium whitespace-nowrap sm:px-2 sm:text-sm ${
              tab === t.key ? "bg-brand-600 text-white" : "text-muted hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="card p-5 md:p-6" role="tabpanel">
        {tab === "paste" && <PasteImport />}
        {tab === "spending" && <ExpenseForm />}
        {tab === "income" && <IncomeForm />}
      </div>
    </div>
  );
}
