import Collapse from "@mui/material/Collapse";
import type { Category, ManualGroup, Statement } from "@template/shared";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { ApiError } from "@/lib/api-client";
import { formatMoney } from "@/lib/money";

import { useUpdateBillDate } from "../api/statement-queries";
import { BubbleDetail } from "./bubble-detail";

const STATUS_COLOR = {
  PAID: "text-income",
  OVERDUE: "text-overdue",
  UPCOMING: "text-owed",
} as const;

const FLOAT_DELAYS = ["0s", "-2s", "-4s", "-1s", "-3s"];

/** Short form for inside the circle. */
function shortDue(s: Statement): string {
  if (s.status === "PAID") return "Paid";
  if (s.daysUntil < 0) return `${String(-s.daysUntil)} days overdue`;
  if (s.daysUntil === 0) return "leaves today";
  return `in ${String(s.daysUntil)} day${s.daysUntil === 1 ? "" : "s"}`;
}

function dueText(s: Statement): string {
  if (s.status === "PAID") return `Paid · ${s.paymentDate}`;
  if (s.daysUntil < 0) return `${String(-s.daysUntil)} days overdue · ${s.paymentDate}`;
  if (s.daysUntil === 0) return `Leaves your bank today · ${s.paymentDate}`;
  return `Leaves your bank in ${String(s.daysUntil)} day${s.daysUntil === 1 ? "" : "s"} · ${s.paymentDate}`;
}

/** The card's debit date: the user knows when the bank really takes the money. */
function DebitDateEditor({
  billId,
  current,
  label,
}: {
  billId: string;
  current: string;
  label: string;
}) {
  const [value, setValue] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const update = useUpdateBillDate();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="w-48">
        <DateField
          id={`debit-${billId}`}
          label={`${label} debit date`}
          value={value}
          onChange={(v) => {
            setValue(v);
            setError(null);
          }}
          error={error ?? undefined}
        />
      </div>
      <Button
        variant="secondary"
        disabled={update.isPending || value === current || value === ""}
        aria-label={`Save ${label} debit date`}
        onClick={() => {
          update.mutate(
            { id: billId, input: { paymentDate: value } },
            {
              onError: (err) => {
                setError(err instanceof ApiError ? err.message : "Could not change the date");
              },
            },
          );
        }}
      >
        Save
      </Button>
    </div>
  );
}

/** `size` is the circle's diameter in rem: bigger statements are bigger bubbles. */
type BubbleProps = { index: number; categories: Category[]; size: number };

/** Opened from a widget: start open, with this category picked. */
type Focus = { initialSelected: string; onClosed: () => void };

/** One combined bank statement. Click the bubble to open its divisions. */
export function StatementBubble({
  statement: s,
  index,
  categories,
  size,
  focus,
}: BubbleProps & { statement: Statement; focus?: Focus | undefined }) {
  const [open, setOpen] = useState(focus !== undefined);
  const title = s.bankName ?? s.cards[0]?.accountName ?? "Statement";
  return (
    <article
      aria-label={`${title} statement ${s.paymentDate}`}
      className={`bubble motion-safe:animate-float ${open ? "" : "bubble-round"}`}
      style={{
        width: open ? "100%" : `${String(size)}rem`,
        transition: "width 0.4s ease, border-radius 0.4s ease",
        animationDelay: FLOAT_DELAYS[index % FLOAT_DELAYS.length] ?? "0s",
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          if (open) focus?.onClosed();
          setOpen(!open);
        }}
        className={`flex size-full flex-col items-center justify-center gap-0.5 p-6 text-center ${open ? "rounded-[2.5rem]" : "rounded-full"}`}
      >
        <span className="max-w-full truncate text-sm font-medium">{title}</span>
        <span className="text-2xl font-bold text-owed tabular-nums">
          {formatMoney(s.total, s.currency)}
        </span>
        <span className={`text-xs font-semibold ${STATUS_COLOR[s.status]}`}>{shortDue(s)}</span>
        <span className="text-xs text-muted">
          {s.cards.length > 1 ? `${String(s.cards.length)} cards · ` : ""}
          {s.transactionCount} {s.transactionCount === 1 ? "transaction" : "transactions"}
        </span>
      </button>
      <Collapse in={open} unmountOnExit>
        <BubbleDetail
          total={s.total}
          currency={s.currency}
          divisions={s.divisions}
          categories={categories}
          initialSelected={focus?.initialSelected ?? null}
        >
          <p className="text-center text-xs text-muted">{dueText(s)}</p>
          {s.status !== "PAID" && (
            <div className="flex flex-col items-center gap-2">
              {s.cards.map((c) => (
                <DebitDateEditor
                  key={c.billId}
                  billId={c.billId}
                  current={s.paymentDate}
                  label={c.accountName}
                />
              ))}
            </div>
          )}
        </BubbleDetail>
      </Collapse>
    </article>
  );
}

/** Transactions that did not come from a statement, grouped by month. */
export function MonthBubble({
  group: g,
  index,
  categories,
  size,
}: BubbleProps & { group: ManualGroup }) {
  const [open, setOpen] = useState(false);
  return (
    <article
      aria-label={`${g.month} everyday spending`}
      className={`bubble motion-safe:animate-float ${open ? "" : "bubble-round"}`}
      style={{
        width: open ? "100%" : `${String(size)}rem`,
        transition: "width 0.4s ease, border-radius 0.4s ease",
        animationDelay: FLOAT_DELAYS[index % FLOAT_DELAYS.length] ?? "0s",
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
        className={`flex size-full flex-col items-center justify-center gap-0.5 p-6 text-center ${open ? "rounded-[2.5rem]" : "rounded-full"}`}
      >
        <span className="text-sm font-medium">{g.month}</span>
        <span className="text-2xl font-bold text-expense tabular-nums">
          {formatMoney(g.spent, g.currency)}
        </span>
        <span className="text-xs text-muted">
          {g.transactionCount} {g.transactionCount === 1 ? "transaction" : "transactions"}
        </span>
      </button>
      <Collapse in={open} unmountOnExit>
        <BubbleDetail
          total={g.spent}
          currency={g.currency}
          divisions={g.divisions}
          categories={categories}
        />
      </Collapse>
    </article>
  );
}
