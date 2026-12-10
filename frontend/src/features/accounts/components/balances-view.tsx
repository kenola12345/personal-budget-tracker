import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import type { Account, CurrencyCode } from "@template/shared";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { formString } from "@/lib/form";
import { formatMoney } from "@/lib/money";

import { useCreateGroup, useDeleteGroup, useSaveOrder, useSummary } from "../api/account-queries";
import { AccountForm } from "./account-form";
import { AccountRow } from "./account-row";

type Props = { mainCurrency: CurrencyCode };

/** "How much do I have right now?": totals per currency, then accounts by group. */
export function BalancesView({ mainCurrency }: Props) {
  const { data, isPending, isError } = useSummary();
  const saveOrder = useSaveOrder();
  const createGroup = useCreateGroup();
  const deleteGroup = useDeleteGroup();
  const [adding, setAdding] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  // Pointer for mouse/touch (with a small distance so taps still click), keyboard for a11y.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (isPending) return <Spinner />;
  if (isError) return <ErrorMessage message="Could not load your balances" />;

  const visible = data.accounts.filter((a) => showArchived || !a.archived);
  const sections: { id: string | null; name: string; accounts: Account[] }[] = [
    ...data.groups.map((g) => ({
      id: g.id,
      name: g.name,
      accounts: visible.filter((a) => a.groupId === g.id),
    })),
    {
      id: null,
      name: data.groups.length > 0 ? "No group" : "",
      accounts: visible.filter((a) => !a.groupId),
    },
  ].filter((s) => s.accounts.length > 0 || s.id !== null);

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!data || !over || active.id === over.id) return;
    const from = data.accounts.find((a) => a.id === active.id);
    const to = data.accounts.find((a) => a.id === over.id);
    // Dragging only reorders within a group; the global order keeps every group's relative order.
    if (!from || !to || from.groupId !== to.groupId) return;
    const ids = data.accounts.map((a) => a.id);
    saveOrder.mutate(arrayMove(ids, ids.indexOf(from.id), ids.indexOf(to.id)));
  }

  function handleGroupSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = formString(new FormData(form), "name").trim();
    if (!name) return;
    createGroup.mutate(
      { name },
      {
        onSuccess: () => {
          form.reset();
        },
      },
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Totals" className="flex flex-col gap-1">
        {data.totals.map((t) => (
          <p
            key={t.currency}
            className={`font-bold text-savings tabular-nums ${t.currency === mainCurrency ? "text-3xl" : "text-xl"}`}
          >
            {formatMoney(t.amount, t.currency)}
            {t.currency !== mainCurrency && (
              <span className="ml-2 rounded bg-surface px-1 text-xs font-medium text-muted">
                {t.currency}
              </span>
            )}
          </p>
        ))}
        <p className="text-xs text-muted">
          Totals are per currency. Nothing is converted between currencies.
        </p>
      </section>

      {data.accounts.length === 0 && !adding && (
        <p className="rounded-card border border-dashed border-line p-6 text-center text-sm text-muted">
          No accounts yet. Add a bank account, PayPay, cash or a card to get started.
        </p>
      )}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        {sections.map((section) => (
          <section key={section.id ?? "none"} className="flex flex-col gap-2">
            {section.name && (
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-muted">{section.name}</h3>
                {section.id && (
                  <Button
                    variant="danger"
                    onClick={() => {
                      if (section.id) deleteGroup.mutate(section.id);
                    }}
                  >
                    Delete group
                  </Button>
                )}
              </div>
            )}
            <SortableContext
              items={section.accounts.map((a) => a.id)}
              strategy={verticalListSortingStrategy}
            >
              <ul className="flex flex-col gap-2">
                {section.accounts.map((a) => (
                  <AccountRow
                    key={a.id}
                    account={a}
                    mainCurrency={mainCurrency}
                    bankOptions={data.accounts.filter(
                      (b) => b.kind !== "CREDIT_CARD" && !b.archived && b.currency === a.currency,
                    )}
                  />
                ))}
              </ul>
            </SortableContext>
          </section>
        ))}
      </DndContext>

      {adding ? (
        <AccountForm
          mainCurrency={mainCurrency}
          groups={data.groups}
          onDone={() => {
            setAdding(false);
          }}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={() => {
              setAdding(true);
            }}
          >
            Add account
          </Button>
          <label className="flex items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => {
                setShowArchived(e.target.checked);
              }}
            />
            Show archived
          </label>
        </div>
      )}

      <form onSubmit={handleGroupSubmit} className="flex items-center gap-2">
        <label htmlFor="group-name" className="sr-only">
          New group name
        </label>
        <input
          id="group-name"
          name="name"
          placeholder="New group (e.g. Daily use)"
          maxLength={30}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm"
        />
        <Button type="submit" variant="secondary" disabled={createGroup.isPending}>
          Add group
        </Button>
      </form>
    </div>
  );
}
