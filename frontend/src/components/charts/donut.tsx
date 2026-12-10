export type DonutSlice = { key: string; value: number; color: string };

const R = 40;
const C = 2 * Math.PI * R;

/** Share of a whole. Slice colors come from the data (each category has its own). */
export function Donut({ slices, label }: { slices: DonutSlice[]; label: string }) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  if (total <= 0) return null;
  // Each slice starts where the previous one ended: a running sum, computed up front.
  const starts = slices.map((_, i) =>
    slices.slice(0, i).reduce((sum, s) => sum + (s.value / total) * C, 0),
  );
  return (
    <svg
      viewBox="0 0 100 100"
      role="img"
      aria-label={label}
      className="size-28 shrink-0 -rotate-90"
    >
      {slices.map((s, i) => {
        const length = (s.value / total) * C;
        return (
          <circle
            key={s.key}
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke={s.color}
            strokeWidth="16"
            strokeDasharray={`${String(length)} ${String(C - length)}`}
            strokeDashoffset={-(starts[i] ?? 0)}
          />
        );
      })}
    </svg>
  );
}
