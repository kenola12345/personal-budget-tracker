import type { Category, ImportPreview } from "@template/shared";

import { CategoryOptions } from "@/components/category-options";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";

export type RowState = {
  include: boolean;
  merchant: string;
  categoryId: string;
  /** Space-separated, edited as text. */
  tags: string;
  ruleSaved: boolean;
};

type Props = {
  preview: ImportPreview;
  edits: Record<number, RowState>;
  categories: Category[];
  onChange: (index: number, patch: Partial<RowState>) => void;
  onAlwaysCategorise: (index: number) => void;
};

const field = "rounded-lg border border-line bg-surface px-2 py-1.5 text-sm";

/** Every parsed row, editable. Duplicates arrive unticked. */
export function PreviewTable({ preview, edits, categories, onChange, onAlwaysCategorise }: Props) {
  return (
    <ul className="flex flex-col gap-2">
      {preview.rows.map((row) => {
        const edit = edits[row.index];
        if (!edit) return null;
        const direction = row.amount < 0 ? "IN" : "OUT";
        const changed =
          edit.categoryId !== "" && edit.categoryId !== (row.suggestedCategoryId ?? "");
        return (
          <li
            key={row.index}
            className={`rounded-card border border-line bg-surface p-3 ${edit.include ? "" : "opacity-60"}`}
          >
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                aria-label={`Import ${row.merchant}`}
                checked={edit.include}
                onChange={(e) => {
                  onChange(row.index, { include: e.target.checked });
                }}
                className="mt-2"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted tabular-nums">{row.date}</span>
                  {row.isDuplicate && (
                    <span className="rounded bg-owed/20 px-1.5 text-xs font-medium">Duplicate</span>
                  )}
                  <span
                    className={`ml-auto text-base font-semibold tabular-nums ${direction === "IN" ? "text-income" : "text-expense"}`}
                  >
                    {direction === "IN" ? "+" : "−"}
                    {formatMoney(Math.abs(row.amount), "JPY")}
                  </span>
                </div>
                <input
                  aria-label={`Merchant for row ${String(row.index + 1)}`}
                  value={edit.merchant}
                  onChange={(e) => {
                    onChange(row.index, { merchant: e.target.value });
                  }}
                  className={field}
                />
                {row.originalCurrency && row.originalAmount !== null && (
                  <p className="text-xs text-muted">
                    <span className="mr-1 rounded bg-page px-1 font-medium">
                      {row.originalCurrency}
                    </span>
                    {(row.originalAmount / 100).toFixed(2)}
                    {row.fxRate ? ` @ ${String(row.fxRate)}` : ""}
                    {row.fxDate ? ` on ${row.fxDate}` : ""} (as printed; not used to convert)
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Category for row ${String(row.index + 1)}`}
                    value={edit.categoryId}
                    onChange={(e) => {
                      onChange(row.index, { categoryId: e.target.value, ruleSaved: false });
                    }}
                    className={`${field} min-w-0 flex-1`}
                  >
                    <option value="">Uncategorised</option>
                    <CategoryOptions categories={categories} direction={direction} />
                  </select>
                  <input
                    aria-label={`Tags for row ${String(row.index + 1)}`}
                    placeholder="tags"
                    value={edit.tags}
                    onChange={(e) => {
                      onChange(row.index, { tags: e.target.value });
                    }}
                    className={`${field} w-28`}
                  />
                </div>
                {changed &&
                  (edit.ruleSaved ? (
                    <p className="text-xs text-income">Rule saved</p>
                  ) : (
                    <div>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          onAlwaysCategorise(row.index);
                        }}
                      >
                        Always categorise “{edit.merchant}” like this
                      </Button>
                    </div>
                  ))}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
