import AddIcon from "@mui/icons-material/Add";
import BarChartIcon from "@mui/icons-material/BarChart";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import LogoutIcon from "@mui/icons-material/Logout";
import PaymentsIcon from "@mui/icons-material/Payments";
import IconButton from "@mui/material/IconButton";
import type { ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";

import { useLogout, useMe } from "@/features/auth/api/auth-queries";

const NAV: { to: string; label: string; icon: ReactNode }[] = [
  { to: "/", label: "Home", icon: <CalendarMonthIcon fontSize="small" /> },
  { to: "/insights", label: "Insights", icon: <BarChartIcon fontSize="small" /> },
  { to: "/add", label: "Add", icon: <AddIcon fontSize="small" /> },
  { to: "/income", label: "Income", icon: <PaymentsIcon fontSize="small" /> },
];

/** One nav: a bottom tab bar on phones, a left sidebar from md up. */
function MainNav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur md:inset-y-0 md:right-auto md:w-56 md:border-t-0 md:border-r md:bg-page md:px-3 md:pt-20 md:pb-6 md:backdrop-blur-none"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-4 px-2 md:flex md:max-w-none md:flex-col md:gap-1 md:px-0">
        {NAV.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `press flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-medium md:min-h-10 md:flex-row md:justify-start md:gap-3 md:rounded-lg md:px-3 md:text-sm ${
                  isActive
                    ? "text-brand-700 md:bg-brand-50"
                    : "text-muted hover:text-ink md:hover:bg-line/60"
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

/** Page frame: brand + log out on top, navigation at the bottom (phone) or left (desktop). */
export function RootLayout() {
  const { user } = useMe();
  const logout = useLogout();
  const { pathname } = useLocation();
  return (
    <div className={user ? "md:pl-56" : undefined}>
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col gap-6 px-4 pt-5 pb-28 md:max-w-3xl md:px-8 md:pt-6 md:pb-12">
        <header className="flex h-10 items-center justify-between gap-4">
          <Link
            to="/"
            className={`flex items-center gap-2 text-[0.9375rem] font-semibold tracking-tight ${
              user ? "md:fixed md:top-6 md:left-6 md:z-20" : ""
            }`}
          >
            <span
              aria-hidden="true"
              className="grid size-6 place-items-center rounded-md bg-brand-600 text-xs font-bold text-white"
            >
              ¥
            </span>
            Money
          </Link>
          {user && (
            <div className="ml-auto">
              <IconButton
                aria-label="Log out"
                onClick={() => {
                  logout.mutate();
                }}
              >
                <LogoutIcon fontSize="small" />
              </IconButton>
            </div>
          )}
        </header>
        {/* Keyed by path so each page fades in once when you navigate. */}
        <main key={pathname} className="page-enter flex flex-1 flex-col">
          <Outlet />
        </main>
        {user && <MainNav />}
      </div>
    </div>
  );
}
