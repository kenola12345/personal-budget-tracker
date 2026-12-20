import { CATEGORIES, type CategoryKey } from "@template/shared";

/** Native select (works well with phone pickers). "Guess it" lets the server pick from the name. */
export function CategorySelect({
  id,
  defaultValue = "",
  allowGuess = false,
}: {
  id: string;
  defaultValue?: CategoryKey | "";
  allowGuess?: boolean;
}) {
  return (
    <label htmlFor={id} className="flex flex-col gap-1 text-sm text-muted">
      Category
      <select
        id={id}
        name="category"
        defaultValue={defaultValue}
        className="rounded-xl border border-line bg-surface px-3 py-2.5 text-base text-ink"
      >
        {allowGuess && <option value="">Guess from the name</option>}
        {CATEGORIES.map((c) => (
          <option key={c.key} value={c.key}>
            {c.emoji} {c.label}
          </option>
        ))}
      </select>
    </label>
  );
}
