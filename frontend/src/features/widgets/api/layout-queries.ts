import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Breakpoint, LayoutPage, WidgetItem } from "@template/shared";

import { fetchLayout, resetLayout, saveLayout } from "./layout.api";

export const layoutKeys = {
  all: ["layouts"] as const,
  one: (page: LayoutPage, breakpoint: Breakpoint) => [...layoutKeys.all, page, breakpoint] as const,
};

export const useLayout = (page: LayoutPage, breakpoint: Breakpoint) =>
  useQuery({
    queryKey: layoutKeys.one(page, breakpoint),
    queryFn: () => fetchLayout(page, breakpoint),
    staleTime: Infinity, // only this screen changes it, and it updates the cache itself
  });

export function useSaveLayout(page: LayoutPage, breakpoint: Breakpoint) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (items: WidgetItem[]) => saveLayout(page, breakpoint, items),
    onSuccess: (layout) => {
      queryClient.setQueryData(layoutKeys.one(page, breakpoint), layout);
    },
  });
}

export function useResetLayout(page: LayoutPage, breakpoint: Breakpoint) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => resetLayout(page, breakpoint),
    onSuccess: () => {
      queryClient.setQueryData(layoutKeys.one(page, breakpoint), { items: null });
    },
  });
}
