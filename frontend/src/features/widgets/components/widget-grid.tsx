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
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import type { LayoutPage, WidgetItem, WidgetSize, WidgetType } from "@template/shared";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";

import { useLayout, useResetLayout, useSaveLayout } from "../api/layout-queries";
import { useBreakpoint } from "../hooks/use-breakpoint";
import type { WidgetDefinition } from "../types/widget-definition";
import { WidgetCard } from "./widget-card";
import { WidgetGallery } from "./widget-gallery";

type Props = {
  page: LayoutPage;
  definitions: Record<WidgetType, WidgetDefinition>;
  /** Shown until the user saves their own arrangement. */
  defaultItems: WidgetItem[];
};

/** The home screen: a grid of widgets the user arranges, like the iPhone home screen. */
export function WidgetGrid({ page, definitions, defaultItems }: Props) {
  const breakpoint = useBreakpoint();
  const layout = useLayout(page, breakpoint);
  const save = useSaveLayout(page, breakpoint);
  const reset = useResetLayout(page, breakpoint);
  // `draft` exists only while editing: Done saves it, Cancel throws it away.
  const [draft, setDraft] = useState<WidgetItem[] | null>(null);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (layout.isPending) return <Spinner />;

  const saved = layout.data?.items ?? defaultItems;
  const editing = draft !== null;
  const items = draft ?? saved;
  // A saved layout can outlive a widget type; skip what we can't render.
  const visible = items.filter((i) => i.type in definitions);

  const startEditing = () => {
    setError(null);
    setDraft(saved);
  };
  const change = (fn: (items: WidgetItem[]) => WidgetItem[]) => {
    setDraft((current) => fn(current ?? saved));
  };

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    change((list) =>
      arrayMove(
        list,
        list.findIndex((i) => i.id === active.id),
        list.findIndex((i) => i.id === over.id),
      ),
    );
  }

  function handleDone() {
    if (!draft) return;
    save.mutate(draft, {
      onSuccess: () => {
        setDraft(null);
      },
      onError: () => {
        setError("Could not save your layout. Try again.");
      },
    });
  }

  function handleReset() {
    if (!window.confirm("Reset the home screen to the default layout?")) return;
    reset.mutate(undefined, {
      onSuccess: () => {
        setDraft(null);
      },
      onError: () => {
        setError("Could not reset the layout.");
      },
    });
  }

  function handleAdd(type: WidgetType, size: WidgetSize) {
    change((list) => [...list, { id: crypto.randomUUID(), type, size, settings: {} }]);
    setGalleryOpen(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {editing ? (
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setGalleryOpen(true);
              }}
              aria-label="Add a widget"
            >
              +
            </Button>
            <Button variant="secondary" onClick={handleReset}>
              Reset to default
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setDraft(null);
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleDone} disabled={save.isPending}>
              Done
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={startEditing}>
            Edit
          </Button>
        )}
      </div>
      {error && <ErrorMessage message={error} />}
      {layout.isError && <p className="text-xs text-muted">Showing the default layout.</p>}

      {visible.length === 0 ? (
        <p className="rounded-card border border-dashed border-line p-6 text-center text-sm text-muted">
          Your home screen is empty. Tap Edit, then + to add a widget.
        </p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={visible.map((i) => i.id)} strategy={rectSortingStrategy}>
            <div className="grid auto-rows-[5.5rem] grid-cols-4 gap-3 md:grid-cols-8">
              {visible.map((item) => {
                const definition = definitions[item.type];
                return (
                  <WidgetCard
                    key={item.id}
                    item={item}
                    definition={definition}
                    editing={editing}
                    onLongPress={startEditing}
                    onRemove={() => {
                      change((list) => list.filter((i) => i.id !== item.id));
                    }}
                    onResize={(size) => {
                      change((list) => list.map((i) => (i.id === item.id ? { ...i, size } : i)));
                    }}
                    onSettings={(settings) => {
                      change((list) =>
                        list.map((i) => (i.id === item.id ? { ...i, settings } : i)),
                      );
                    }}
                  >
                    {definition.render({ size: item.size, settings: item.settings })}
                  </WidgetCard>
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {galleryOpen && (
        <WidgetGallery
          definitions={definitions}
          onAdd={handleAdd}
          onClose={() => {
            setGalleryOpen(false);
          }}
        />
      )}
    </div>
  );
}
