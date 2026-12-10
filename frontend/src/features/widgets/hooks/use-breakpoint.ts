import type { Breakpoint } from "@template/shared";
import { useSyncExternalStore } from "react";

const QUERY = "(min-width: 768px)";

function subscribe(callback: () => void): () => void {
  if (typeof window.matchMedia !== "function") return () => undefined;
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", callback);
  return () => {
    media.removeEventListener("change", callback);
  };
}

const read = (): Breakpoint =>
  typeof window.matchMedia === "function" && window.matchMedia(QUERY).matches
    ? "desktop"
    : "mobile";

/** Phone and desktop keep separate layouts, so the grid needs to know which one it is on. */
export function useBreakpoint(): Breakpoint {
  return useSyncExternalStore(subscribe, read, () => "mobile");
}
