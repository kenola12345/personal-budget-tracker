import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import LinearProgress from "@mui/material/LinearProgress";
import type { Category, CurrencyCode, Division } from "@template/shared";

import { formatMoney } from "@/lib/money";

const FALLBACK_COLOR = "#94A3B8";

type Props = {
  divisions: Division[];
  categories: Category[];
  currency: CurrencyCode;
  /** Total the percentages are measured against. */
  total: number;
  /** Top-level division keys that start expanded. */
  expanded?: string[];
};

/**
 * "See more": category -> subcategory -> transaction as nested accordions. Collapsed by default,
 * so the bubble stays calm until the user asks for the detail.
 */
export function DivisionTree({ divisions, categories, currency, total, expanded = [] }: Props) {
  const find = (id: string | null) => categories.find((c) => c.id === id);
  const name = (id: string | null) => find(id)?.name ?? "Uncategorised";
  const color = (id: string | null) => find(id)?.color ?? FALLBACK_COLOR;

  const row = (d: Division, depth: number) => {
    const percent = total > 0 ? Math.round((d.amount / total) * 100) : 0;
    const key = d.categoryId ?? "none";
    return (
      <Accordion
        key={key}
        defaultExpanded={depth === 0 && expanded.includes(key)}
        disableGutters
        elevation={0}
        sx={{
          bgcolor: "rgb(255 255 255 / 0.6)",
          borderRadius: "1rem !important",
          "&::before": { display: "none" },
        }}
      >
        <AccordionSummary
          expandIcon={<ExpandMoreIcon />}
          aria-label={`${name(d.categoryId)} details`}
        >
          <span className="flex w-full min-w-0 items-center justify-between gap-2 pr-2 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="size-3 shrink-0 rounded-full"
                style={{ backgroundColor: color(d.categoryId) }}
              />
              <span className="truncate font-medium">{name(d.categoryId)}</span>
              <span className="text-xs text-muted">{percent}%</span>
            </span>
            <span className="tabular-nums">{formatMoney(d.amount, currency)}</span>
          </span>
        </AccordionSummary>
        <AccordionDetails sx={{ pt: 0 }}>
          <LinearProgress
            variant="determinate"
            value={percent}
            aria-hidden="true"
            sx={{
              mb: 1,
              height: "0.25rem",
              borderRadius: 999,
              bgcolor: "action.hover",
              "& .MuiLinearProgress-bar": { bgcolor: color(d.categoryId) },
            }}
          />
          {d.children.length > 0 && (
            <div className="mb-2 flex flex-col gap-1">
              {d.children.map((c) => row(c, depth + 1))}
            </div>
          )}
          <ul className="flex flex-col gap-1">
            {d.entries.map((e, i) => (
              <li
                key={`${e.transaction.id}-${String(i)}`}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <span className="truncate">
                  {e.transaction.merchant}{" "}
                  <span className="text-muted">{e.transaction.date.slice(5)}</span>
                </span>
                <span className="tabular-nums">{formatMoney(e.amount, currency)}</span>
              </li>
            ))}
          </ul>
        </AccordionDetails>
      </Accordion>
    );
  };

  return <div className="flex flex-col gap-1">{divisions.map((d) => row(d, 0))}</div>;
}
