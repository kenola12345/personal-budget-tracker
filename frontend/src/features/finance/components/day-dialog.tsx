import CloseIcon from "@mui/icons-material/Close";
import Dialog from "@mui/material/Dialog";
import IconButton from "@mui/material/IconButton";
import Slide from "@mui/material/Slide";
import { categoryOf, type Expense } from "@template/shared";
import { forwardRef, type ReactElement, type Ref } from "react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { dayLabel } from "@/lib/dates";
import { formatYen } from "@/lib/money";

import { useDeleteExpense, useExpenses, useIncomes } from "../api/finance-queries";
import { ExpenseForm } from "./expense-form";

/** The day sheet slides up from the bottom (it sits at the bottom edge on phones). */
const SlideUp = forwardRef(function SlideUp(
  props: { children: ReactElement; in?: boolean },
  ref: Ref<unknown>,
) {
  return <Slide direction="up" ref={ref} {...props} />;
});

function ExpenseRow({ expense }: { expense: Expense }) {
  const remove = useDeleteExpense();
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <li className="row p-3">
        <ExpenseForm
          expense={expense}
          onDone={() => {
            setEditing(false);
          }}
        />
      </li>
    );
  }
  const category = categoryOf(expense.category);
  return (
    <li className="row flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
      <span className="text-xl" aria-hidden="true">
        {category.emoji}
      </span>
      <span className="min-w-0 flex-1 basis-28">
        <span className="block truncate text-sm font-medium">{expense.merchant}</span>
        <span className="block text-xs text-muted">
          {category.label}
          {expense.source !== "OTHER" &&
            ` · ${expense.source === "PAYPAY" ? "PayPay" : "Yokohama"}`}
        </span>
      </span>
      <span className="shrink-0 num font-medium whitespace-nowrap text-spend">
        {formatYen(expense.amount)}
      </span>
      <span className="flex w-full justify-end sm:w-auto">
        <Button
          variant="secondary"
          aria-label={`Edit ${expense.merchant}`}
          onClick={() => {
            setEditing(true);
          }}
        >
          Edit
        </Button>
        <Button
          variant="danger"
          aria-label={`Delete ${expense.merchant}`}
          onClick={() => {
            if (window.confirm(`Delete ${expense.merchant}?`)) remove.mutate(expense.id);
          }}
        >
          Delete
        </Button>
      </span>
    </li>
  );
}

/** One day: what was spent (edit or delete any of it), what came in, and a way to add more. */
export function DayDialog({ date, onClose }: { date: string; onClose: () => void }) {
  const month = date.slice(0, 7);
  const expenses = useExpenses(month);
  const incomes = useIncomes(month);
  const [adding, setAdding] = useState(false);

  const spending = (expenses.data ?? []).filter((e) => e.date === date);
  const came = (incomes.data ?? []).filter((i) => i.date === date);
  const total = spending.reduce((sum, e) => sum + e.amount, 0);

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-label={dayLabel(date)}
      slots={{ transition: SlideUp }}
      sx={{
        "& .MuiDialog-container": { alignItems: { xs: "flex-end", sm: "center" } },
        "& .MuiDialog-paper": {
          m: { xs: 0, sm: 4 },
          width: { xs: "100%", sm: undefined },
          maxHeight: { xs: "88dvh", sm: undefined },
          borderBottomLeftRadius: { xs: 0, sm: 16 },
          borderBottomRightRadius: { xs: 0, sm: 16 },
        },
      }}
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">{dayLabel(date)}</h3>
            <p className="text-sm text-muted">
              {spending.length === 0 ? "Nothing spent" : `Spent ${formatYen(total)}`}
            </p>
          </div>
          <IconButton aria-label="Close" onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </div>

        {expenses.isPending || incomes.isPending ? (
          <Spinner />
        ) : expenses.isError || incomes.isError ? (
          <ErrorMessage message="Could not load this day" />
        ) : (
          <>
            {came.map((i) => (
              <p key={i.id} className="row flex justify-between px-3 py-2.5 text-sm">
                <span>💴 {i.label}</span>
                <span className="num font-medium text-income">+{formatYen(i.amount)}</span>
              </p>
            ))}
            {spending.length > 0 && (
              <ul className="flex flex-col gap-2" aria-label="Spending">
                {spending.map((e) => (
                  <ExpenseRow key={e.id} expense={e} />
                ))}
              </ul>
            )}
          </>
        )}

        {adding ? (
          <div className="row p-3">
            <ExpenseForm
              date={date}
              onDone={() => {
                setAdding(false);
              }}
            />
          </div>
        ) : (
          <div>
            <Button
              onClick={() => {
                setAdding(true);
              }}
            >
              Add spending for this day
            </Button>
          </div>
        )}
      </div>
    </Dialog>
  );
}
