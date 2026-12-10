import type { Breakpoint, Layout, LayoutPage, WidgetItem } from "@template/shared";

import { apiFetch, jsonBody } from "@/lib/api-client";

const url = (page: LayoutPage, breakpoint: Breakpoint) =>
  `/layouts/${page}?breakpoint=${breakpoint}`;

export const fetchLayout = (page: LayoutPage, breakpoint: Breakpoint): Promise<Layout> =>
  apiFetch<Layout>(url(page, breakpoint));

export const saveLayout = (
  page: LayoutPage,
  breakpoint: Breakpoint,
  items: WidgetItem[],
): Promise<Layout> =>
  apiFetch<Layout>(url(page, breakpoint), { method: "PUT", ...jsonBody({ items }) });

export const resetLayout = (page: LayoutPage, breakpoint: Breakpoint): Promise<void> =>
  apiFetch<undefined>(url(page, breakpoint), { method: "DELETE" });
