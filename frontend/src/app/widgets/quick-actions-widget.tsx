import { Link } from "react-router";

const ACTIONS = [
  { to: "/import", label: "Paste statement" },
  { to: "/transactions", label: "Add transaction" },
  { to: "/balances", label: "Update balance" },
];

/** Shortcuts to the three things done most often. */
export function QuickActionsWidget() {
  return (
    <div className="flex flex-wrap gap-2">
      {ACTIONS.map((a) => (
        <Link
          key={a.to}
          to={a.to}
          className="rounded-lg border border-line px-3 py-2 text-sm font-medium hover:bg-brand-50"
        >
          {a.label}
        </Link>
      ))}
    </div>
  );
}
