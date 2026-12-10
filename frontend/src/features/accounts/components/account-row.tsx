import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Collapse from "@mui/material/Collapse";
import { type Account, type CurrencyCode } from "@template/shared";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { formString } from "@/lib/form";
import { formatMoney, parseAmount } from "@/lib/money";

import { useDeleteAccount, useRecordBalance, useUpdateAccount } from "../api/account-queries";

type Props = {
  account: Account;
  mainCurrency: CurrencyCode;
  /** Accounts a card could be paid from (same currency, not a card). */
  bankOptions: Account[];
  /** Diameter of the closed bubble in rem: bigger balances are bigger bubbles. */
  size: number;
};

const KIND_LABEL = {
  BANK: "Bank",
  EMONEY: "E-money",
  CASH: "Cash",
  CREDIT_CARD: "Credit card",
  SAVINGS: "Savings",
  OTHER: "Other",
} as const;

// dnd-kit hands out ref callbacks and listeners together; the React Compiler lint misreads that as
// reading a ref during render. It is the documented usage.
/* eslint-disable react-hooks/refs */
/** One sortable account. The drag handle is a real button, so it works with the keyboard too. */
export function AccountRow({ account, mainCurrency, bankOptions, size }: Props) {
  const sortable = useSortable({ id: account.id });
  const [open, setOpen] = useState(false);
  const [editing, setIsEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const record = useRecordBalance();
  const update = useUpdateAccount();
  const remove = useDeleteAccount();
  const isCard = account.kind === "CREDIT_CARD";

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = formString(new FormData(event.currentTarget), "amount");
    const entered = parseAmount(text, account.currency);
    if (entered === null) {
      setError(`Enter a valid amount in ${account.currency}`);
      return;
    }
    setError(null);
    // Cards are typed as "amount owed" but stored negative, so totals are simply a sum.
    const amount = isCard ? -Math.abs(entered) : entered;
    record.mutate(
      { id: account.id, amount },
      {
        onSuccess: () => {
          setIsEditing(false);
        },
        onError: () => {
          setError("Could not save the balance");
        },
      },
    );
  }

  const owed = isCard && account.balance !== null;
  const shown = owed ? Math.abs(account.balance ?? 0) : account.balance;

  const balanceText = (
    <span className={`font-bold tabular-nums ${owed ? "text-owed" : "text-savings"}`}>
      {shown === null ? "—" : formatMoney(shown, account.currency)}
    </span>
  );
  const kindText = `${account.customKindLabel ?? KIND_LABEL[account.kind]}${
    account.institution ? ` · ${account.institution}` : ""
  }${account.includeInTotal ? "" : " · hidden from totals"}`;

  return (
    <li
      ref={sortable.setNodeRef}
      style={{
        transform: CSS.Transform.toString(sortable.transform),
        transition: `${sortable.transition ?? ""}, width 0.4s ease`,
        width: open ? "100%" : `${String(size)}rem`,
      }}
      className={`bubble relative motion-safe:animate-float ${open ? "" : "bubble-round"} ${
        sortable.isDragging ? "z-10 shadow-lg" : ""
      } ${account.archived ? "opacity-60" : ""}`}
    >
      <button
        type="button"
        ref={sortable.setActivatorNodeRef}
        {...sortable.attributes}
        {...sortable.listeners}
        aria-label={`Reorder ${account.name}`}
        className="absolute top-3 left-1/2 z-10 -translate-x-1/2 cursor-grab touch-none px-2 text-xs text-muted"
      >
        ⠿
      </button>
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${account.name} ${kindText}`}
        onClick={() => {
          setOpen(!open);
          setIsEditing(false);
          setError(null);
        }}
        className={`flex size-full items-center justify-center gap-3 p-6 text-center ${
          open ? "flex-row rounded-[2.5rem] text-left" : "flex-col rounded-full"
        }`}
      >
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full"
          style={{ backgroundColor: `${account.color}33` }}
        >
          {account.icon}
        </span>
        <span className={`min-w-0 ${open ? "flex-1" : ""}`}>
          <span className="block max-w-full truncate text-sm font-medium">{account.name}</span>
          <span className="block text-xs text-muted">{kindText}</span>
        </span>
        <span className={open ? "text-right text-xl" : "text-lg"}>
          {balanceText}
          <span className="block text-xs text-muted">
            {account.currency !== mainCurrency && (
              <span className="mr-1 rounded bg-page px-1 font-medium">{account.currency}</span>
            )}
            {owed ? "owed" : ""}
          </span>
        </span>
      </button>

      <Collapse in={open} unmountOnExit>
        <div className="flex flex-col gap-3 px-6 pb-6">
          {editing ? (
            <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-2" noValidate>
              <div className="flex flex-col gap-1">
                <label htmlFor={`amount-${account.id}`} className="text-xs font-medium">
                  {isCard ? "Amount owed" : "Current balance"} ({account.currency})
                </label>
                <input
                  id={`amount-${account.id}`}
                  name="amount"
                  inputMode="decimal"
                  autoFocus
                  className="rounded-full border border-line bg-white/80 px-4 py-2 text-sm tabular-nums"
                />
              </div>
              <Button type="submit" disabled={record.isPending}>
                Save
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setIsEditing(false);
                  setError(null);
                }}
              >
                Cancel
              </Button>
              {error && <ErrorMessage message={error} />}
            </form>
          ) : (
            <div>
              <Button
                onClick={() => {
                  setIsEditing(true);
                }}
              >
                Update balance
              </Button>
            </div>
          )}

          {/* "See more": the less common actions stay tucked away until asked for. */}
          <Accordion
            disableGutters
            elevation={0}
            sx={{
              bgcolor: "rgb(255 255 255 / 0.6)",
              borderRadius: "1rem !important",
              "&::before": { display: "none" },
            }}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>More</AccordionSummary>
            <AccordionDetails className="flex flex-col gap-3">
              {isCard && (
                <div className="flex items-center gap-2 text-sm">
                  <label htmlFor={`bank-${account.id}`} className="text-muted">
                    Paid from
                  </label>
                  <select
                    id={`bank-${account.id}`}
                    value={account.linkedAccountId ?? ""}
                    onChange={(e) => {
                      update.mutate({
                        id: account.id,
                        input: { linkedAccountId: e.target.value || null },
                      });
                    }}
                    className="rounded-full border border-line bg-white/80 px-3 py-1.5 text-sm"
                  >
                    <option value="">Not set</option>
                    {bankOptions.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex flex-wrap gap-2 text-sm">
                <Button
                  variant="secondary"
                  onClick={() => {
                    update.mutate({
                      id: account.id,
                      input: { includeInTotal: !account.includeInTotal },
                    });
                  }}
                >
                  {account.includeInTotal ? "Hide from totals" : "Include in totals"}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    update.mutate({ id: account.id, input: { archived: !account.archived } });
                  }}
                >
                  {account.archived ? "Unarchive" : "Archive"}
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    if (window.confirm(`Delete ${account.name} and its balance history?`)) {
                      remove.mutate(account.id);
                    }
                  }}
                >
                  Delete
                </Button>
              </div>
            </AccordionDetails>
          </Accordion>
        </div>
      </Collapse>
    </li>
  );
}
