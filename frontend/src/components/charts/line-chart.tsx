import { useState } from "react";

export type ChartPoint = {
  label: string;
  value: number | null;
  /** Longer text for the hover tooltip, e.g. "December 2026". Defaults to `label`. */
  title?: string;
};

type Props = {
  points: ChartPoint[];
  /** Text colour class: the line, dots and fill use currentColor. */
  className?: string;
  /** Turns a value into the text shown on the axis. */
  format: (value: number) => string;
  label: string;
  /** Show axis text (off for the tiny widget version). */
  axes?: boolean;
  /** Called with the point index when a dot is clicked (or Enter is pressed on it). */
  onSelect?: (index: number) => void;
  /** Index of the point that stays highlighted. */
  selected?: number | null;
};

const W = 320;
const H = 140;
const PAD = { top: 14, right: 12, bottom: 22, left: 12 };

/** A smooth line over time. Missing months (null) leave a gap instead of a fake zero. */
export function LineChart({
  points,
  className = "",
  format,
  label,
  axes = true,
  onSelect,
  selected = null,
}: Props) {
  const [active, setActive] = useState<number | null>(null);
  const values = points.flatMap((p) => (p.value === null ? [] : [p.value]));
  if (values.length === 0) return null;
  const min = Math.min(0, ...values);
  const max = Math.max(1, ...values);
  const x = (i: number) =>
    PAD.left +
    (points.length === 1
      ? (W - PAD.left - PAD.right) / 2
      : (i / (points.length - 1)) * (W - PAD.left - PAD.right));
  const y = (v: number) =>
    PAD.top + (1 - (v - min) / (max - min || 1)) * (H - PAD.top - PAD.bottom);

  const drawn = points.flatMap((p, i) =>
    p.value === null ? [] : [{ i, px: x(i), py: y(p.value), v: p.value }],
  );
  // Catmull-Rom style smoothing: gentle curves, never overshooting the data by much.
  const path = drawn
    .map((pt, k) => {
      if (k === 0) return `M ${String(pt.px)} ${String(pt.py)}`;
      const prev = drawn[k - 1];
      if (!prev) return "";
      const cx = (prev.px + pt.px) / 2;
      return `C ${String(cx)} ${String(prev.py)}, ${String(cx)} ${String(pt.py)}, ${String(pt.px)} ${String(pt.py)}`;
    })
    .join(" ");
  const first = drawn[0];
  const last = drawn[drawn.length - 1];
  const baseline = y(Math.max(min, 0));
  const area =
    first && last
      ? `${path} L ${String(last.px)} ${String(baseline)} L ${String(first.px)} ${String(baseline)} Z`
      : "";
  const gradientId = `fill-${label.replace(/\W/g, "")}`;
  const step = Math.ceil(points.length / 6);

  return (
    <svg
      viewBox={`0 0 ${String(W)} ${String(H)}`}
      role="img"
      aria-label={label}
      className={`h-auto w-full ${className}`}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.35" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line
        x1={PAD.left}
        x2={W - PAD.right}
        y1={baseline}
        y2={baseline}
        stroke="currentColor"
        strokeOpacity="0.15"
      />
      <path d={area} fill={`url(#${gradientId})`} />
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      {drawn.map((pt) => (
        <circle
          key={pt.i}
          cx={pt.px}
          cy={pt.py}
          r="3.2"
          fill="white"
          stroke="currentColor"
          strokeWidth="2"
        />
      ))}
      {/* Big invisible targets: hover or focus a month to see exactly what it represents. */}
      {drawn.map((pt) => (
        <circle
          key={`hit-${String(pt.i)}`}
          cx={pt.px}
          cy={pt.py}
          r="11"
          fill="transparent"
          tabIndex={0}
          role="img"
          aria-label={`${points[pt.i]?.title ?? points[pt.i]?.label ?? ""}: ${format(pt.v)}`}
          onMouseEnter={() => {
            setActive(pt.i);
          }}
          onMouseLeave={() => {
            setActive(null);
          }}
          onFocus={() => {
            setActive(pt.i);
          }}
          onBlur={() => {
            setActive(null);
          }}
          onClick={() => {
            onSelect?.(pt.i);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelect?.(pt.i);
            }
          }}
          className="cursor-pointer outline-none"
        />
      ))}
      {drawn
        .filter((pt) => pt.i === active || pt.i === selected)
        .map((pt) => {
          const text = `${points[pt.i]?.title ?? points[pt.i]?.label ?? ""} · ${format(pt.v)}`;
          const width = text.length * 5.2 + 14;
          const left = Math.min(Math.max(pt.px - width / 2, 2), W - width - 2);
          const top = pt.py > 40 ? pt.py - 30 : pt.py + 12;
          return (
            <g key="tip" pointerEvents="none">
              <circle cx={pt.px} cy={pt.py} r="5" fill="currentColor" />
              <rect
                x={left}
                y={top}
                width={width}
                height="20"
                rx="10"
                fill="white"
                stroke="currentColor"
                strokeOpacity="0.4"
              />
              <text
                x={left + width / 2}
                y={top + 13.5}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="600"
                fill="currentColor"
              >
                {text}
              </text>
            </g>
          );
        })}
      {axes && (
        <>
          {points.map((p, i) =>
            i % step === 0 || i === points.length - 1 ? (
              <text
                key={p.label + String(i)}
                x={x(i)}
                y={H - 6}
                textAnchor="middle"
                fontSize="9"
                className="fill-muted"
              >
                {p.label}
              </text>
            ) : null,
          )}
          {last && (
            <text
              x={last.px}
              y={Math.max(10, last.py - 8)}
              textAnchor="end"
              fontSize="9"
              fontWeight="600"
              fill="currentColor"
            >
              {format(last.v)}
            </text>
          )}
        </>
      )}
    </svg>
  );
}
