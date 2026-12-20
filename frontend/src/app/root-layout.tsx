import AddIcon from "@mui/icons-material/Add";
import BarChartIcon from "@mui/icons-material/BarChart";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import LogoutIcon from "@mui/icons-material/Logout";
import PaymentsIcon from "@mui/icons-material/Payments";
import IconButton from "@mui/material/IconButton";
import type { ReactNode } from "react";
import { Link, NavLink, Outlet } from "react-router";

import { useLogout, useMe } from "@/features/auth/api/auth-queries";

const NAV: { to: string; label: string; icon: ReactNode }[] = [
  { to: "/", label: "Home", icon: <CalendarMonthIcon /> },
  { to: "/insights", label: "Insights", icon: <BarChartIcon /> },
  { to: "/add", label: "Add", icon: <AddIcon /> },
  { to: "/income", label: "Income", icon: <PaymentsIcon /> },
];

function BottomNav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-4 px-2 md:max-w-3xl">
        {NAV.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2 text-xs font-medium ${
                  isActive ? "text-brand-700" : "text-muted"
                }`
              }
            >
              {item.icon}
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Page frame: title + log out on top, the four places on the bottom. Every route renders in <Outlet />. */
export function RootLayout() {
  const { user } = useMe();
  const logout = useLogout();
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col gap-4 px-4 pt-6 pb-28 md:max-w-3xl">
      <header className="flex items-center justify-between gap-4">
        <Link to="/" className="text-xl font-extrabold tracking-tight">
          Money
        </Link>
        {user && (
          <IconButton
            aria-label="Log out"
            onClick={() => {
              logout.mutate();
            }}
          >
            <LogoutIcon />
          </IconButton>
        )}
      </header>
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
      {user && <BottomNav />}
    </div>
  );
}
