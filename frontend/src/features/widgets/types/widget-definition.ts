import type { WidgetSize, WidgetType } from "@template/shared";
import type { ComponentType, ReactNode } from "react";

export type WidgetSettings = Record<string, string | number>;

/**
 * Everything the grid needs to know about a widget type. The grid knows nothing about money:
 * the widget components come from app/widget-registry.tsx, the only place allowed to combine features.
 */
export type WidgetDefinition = {
  type: WidgetType;
  title: string;
  description: string;
  sizes: readonly WidgetSize[];
  defaultSize: WidgetSize;
  render: (props: { size: WidgetSize; settings: WidgetSettings }) => ReactNode;
  /** Background tint, by meaning (see styles/index.css). */
  tint: "owed" | "savings" | "fixed" | "expense" | "income" | "brand";
  /** Where tapping the widget goes (outside edit mode). */
  href?: string;
  /** Optional editor for the widget's own choices (which account, ...). */
  SettingsEditor?: ComponentType<{
    settings: WidgetSettings;
    onChange: (settings: WidgetSettings) => void;
  }>;
};
