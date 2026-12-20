import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import IconButton from "@mui/material/IconButton";

import { monthLabel, shiftMonth } from "@/lib/dates";

/** ‹ October 2026 ›  Moves one month at a time. */
export function MonthSwitcher({
  month,
  onChange,
}: {
  month: string;
  onChange: (month: string) => void;
}) {
  return (
    <div className="flex items-center justify-between">
      <IconButton
        aria-label="Previous month"
        onClick={() => {
          onChange(shiftMonth(month, -1));
        }}
      >
        <ChevronLeftIcon />
      </IconButton>
      <h2 className="text-lg font-semibold" aria-live="polite">
        {monthLabel(month)}
      </h2>
      <IconButton
        aria-label="Next month"
        onClick={() => {
          onChange(shiftMonth(month, 1));
        }}
      >
        <ChevronRightIcon />
      </IconButton>
    </div>
  );
}
