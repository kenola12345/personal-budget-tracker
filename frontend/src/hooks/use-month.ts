import { useSearchParams } from "react-router";

import { currentMonth } from "@/lib/dates";

/** The month being looked at lives in the URL (?month=2026-10), so every page and a reload agree. */
export function useMonth(): [string, (month: string) => void] {
  const [params, setParams] = useSearchParams();
  const raw = params.get("month");
  const month = raw && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw) ? raw : currentMonth();
  return [
    month,
    (next) => {
      setParams(next === currentMonth() ? {} : { month: next }, { replace: true });
    },
  ];
}
