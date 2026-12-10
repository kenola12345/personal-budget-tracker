export type BarGroup = { label: string; a: number; b: number };

/** Two bars per group (e.g. income and expenses per month). Colors are CSS classes using tokens. */
export function Bars({
  groups,
  aClass,
  bClass,
  label,
}: {
  groups: BarGroup[];
  aClass: string;
  bClass: string;
  label: string;
}) {
  const max = Math.max(1, ...groups.flatMap((g) => [g.a, g.b]));
  const slot = 100 / groups.length;
  return (
    <svg viewBox="0 0 100 52" role="img" aria-label={label} className="h-full min-h-24 w-full">
      {groups.map((g, i) => {
        const x = i * slot + slot * 0.15;
        const w = slot * 0.3;
        const ha = (g.a / max) * 38;
        const hb = (g.b / max) * 38;
        return (
          <g key={g.label}>
            <rect
              x={x}
              y={42 - ha}
              width={w}
              height={ha}
              rx="1"
              className={aClass}
              fill="currentColor"
            />
            <rect
              x={x + w + 0.5}
              y={42 - hb}
              width={w}
              height={hb}
              rx="1"
              className={bClass}
              fill="currentColor"
            />
            <text
              x={i * slot + slot / 2}
              y="50"
              textAnchor="middle"
              fontSize="4"
              className="fill-muted"
            >
              {g.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
