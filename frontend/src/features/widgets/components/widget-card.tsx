import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import RemoveIcon from "@mui/icons-material/Remove";
import SettingsIcon from "@mui/icons-material/Settings";
import IconButton from "@mui/material/IconButton";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { WIDGET_SIZES, type WidgetItem, type WidgetSize } from "@template/shared";
import { type ReactNode, useRef, useState } from "react";
import { Link } from "react-router";

import type { WidgetDefinition } from "../types/widget-definition";

const SPAN: Record<WidgetSize, string> = {
  small: "col-span-2 row-span-2",
  medium: "col-span-4 row-span-2",
  large: "col-span-4 row-span-4",
};
const SIZE_LABEL: Record<WidgetSize, string> = { small: "S", medium: "M", large: "L" };
const LONG_PRESS_MS = 600;

type Props = {
  item: WidgetItem;
  definition: WidgetDefinition;
  editing: boolean;
  onLongPress: () => void;
  onRemove: () => void;
  onResize: (size: WidgetSize) => void;
  onSettings: (settings: WidgetItem["settings"]) => void;
  children: ReactNode;
};

// dnd-kit hands out ref callbacks and listeners together; the React Compiler lint misreads that as
// reading a ref during render. It is the documented usage.
/* eslint-disable react-hooks/refs, @typescript-eslint/no-deprecated */

/** One widget on the grid. In edit mode it wiggles, shows − / size / settings, and can be dragged. */
export function WidgetCard({
  item,
  definition,
  editing,
  onLongPress,
  onRemove,
  onResize,
  onSettings,
  children,
}: Props) {
  const sortable = useSortable({ id: item.id, disabled: !editing });
  const timer = useRef<number | undefined>(undefined);
  const [showSettings, setShowSettings] = useState(false);
  const Editor = definition.SettingsEditor;

  const cancelPress = () => {
    window.clearTimeout(timer.current);
  };

  return (
    <section
      ref={sortable.setNodeRef}
      aria-label={definition.title}
      style={{
        transform: CSS.Transform.toString(sortable.transform),
        transition: sortable.transition,
      }}
      // Long-press enters edit mode, like the iPhone home screen. Moving or lifting cancels it.
      onPointerDown={() => {
        if (!editing) timer.current = window.setTimeout(onLongPress, LONG_PRESS_MS);
      }}
      onPointerUp={cancelPress}
      onPointerLeave={cancelPress}
      onPointerMove={cancelPress}
      className={`relative min-h-0 ${SPAN[item.size]} ${sortable.isDragging ? "z-10" : ""}`}
    >
      {!editing && definition.href && (
        // The whole card opens its page, with a view transition that grows the new page in.
        <Link
          to={definition.href}
          viewTransition
          aria-label={`Open ${definition.title}`}
          className="absolute inset-0 z-0 rounded-[inherit]"
        />
      )}
      {editing && (
        // The whole card is the drag handle; it is a real focusable element so Space + arrows work.
        <div
          ref={sortable.setActivatorNodeRef}
          {...sortable.attributes}
          {...sortable.listeners}
          aria-label={`Move ${definition.title}`}
          className="absolute inset-0 z-10 cursor-grab touch-none rounded-card"
        />
      )}
      {/* The wiggle lives on this inner box: an animation would override dnd-kit's drag transform
          if it were on the same element as the sortable section. */}
      <div
        data-tint={definition.tint}
        className={`bubble pointer-events-none relative z-[1] flex h-full flex-col gap-2 overflow-hidden p-4 ${
          editing ? "motion-safe:animate-wiggle" : ""
        } ${sortable.isDragging ? "shadow-lg" : ""}`}
      >
        <h3 className="text-xs font-medium text-muted">{definition.title}</h3>
        <div className={`min-h-0 flex-1 overflow-hidden ${editing ? "pointer-events-none" : ""}`}>
          {children}
        </div>
      </div>

      {editing && (
        <>
          <IconButton
            aria-label={`Remove ${definition.title}`}
            onClick={onRemove}
            size="small"
            sx={{
              position: "absolute",
              top: "0.5rem",
              right: "0.5rem",
              zIndex: 20,
              bgcolor: "error.main",
              color: "#fff",
              "&:hover": { bgcolor: "error.dark" },
            }}
          >
            <RemoveIcon fontSize="small" />
          </IconButton>
          <div className="absolute right-2 bottom-2 z-20 flex items-center gap-1">
            {Editor && (
              <IconButton
                aria-label={`${definition.title} settings`}
                aria-expanded={showSettings}
                onClick={() => {
                  setShowSettings(!showSettings);
                }}
                size="small"
                sx={{ bgcolor: "background.paper", border: 1, borderColor: "divider" }}
              >
                <SettingsIcon fontSize="small" />
              </IconButton>
            )}
            {definition.sizes.length > 1 && (
              <ToggleButtonGroup
                exclusive
                size="small"
                value={item.size}
                aria-label={`${definition.title} size`}
                onChange={(_, size: WidgetSize | null) => {
                  if (size) onResize(size);
                }}
                sx={{ bgcolor: "background.paper", borderRadius: 999 }}
              >
                {WIDGET_SIZES.filter((s) => definition.sizes.includes(s)).map((s) => (
                  <ToggleButton
                    key={s}
                    value={s}
                    aria-label={`${definition.title} ${s}`}
                    sx={{ px: 1.25, py: 0.25, borderRadius: 999, fontSize: "0.75rem" }}
                  >
                    {SIZE_LABEL[s]}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            )}
          </div>
          {Editor && showSettings && (
            <div className="bubble absolute inset-x-2 bottom-12 z-20 p-3 shadow-lg">
              <Editor settings={item.settings} onChange={onSettings} />
            </div>
          )}
        </>
      )}
    </section>
  );
}
