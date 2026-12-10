import { NavLink, Outlet } from "react-router";

import { Button } from "@/components/ui/button";
import { useLogout, useMe } from "@/features/auth/api/auth-queries";

/** Shared page frame (header + centered content). Every route renders inside <Outlet />. */
export function RootLayout() {
  const { user } = useMe();
  const logout = useLogout();

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col gap-6 px-4 py-10">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Personal Finance Tracker</h1>
          <p className="text-sm text-muted">What I have, what came in, what went out, what I owe</p>
        </div>
        {user && (
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted">{user.name}</span>
            <Button
              variant="secondary"
              onClick={() => {
                logout.mutate();
              }}
            >
              Log out
            </Button>
          </div>
        )}
      </header>
      {user && (
        <nav aria-label="Main" className="flex gap-4 text-sm">
          <NavLink
            to="/"
            end
            className={({ isActive }) => (isActive ? "font-semibold" : "text-muted")}
          >
            Home
          </NavLink>
          <NavLink
            to="/balances"
            className={({ isActive }) => (isActive ? "font-semibold" : "text-muted")}
          >
            Balances
          </NavLink>
        </nav>
      )}
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
    </div>
  );
}
