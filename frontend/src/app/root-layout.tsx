/* eslint-disable @typescript-eslint/no-deprecated -- router viewTransition prop drives the page animation */
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import LogoutIcon from "@mui/icons-material/Logout";
import MenuIcon from "@mui/icons-material/Menu";
import Dialog from "@mui/material/Dialog";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import Zoom from "@mui/material/Zoom";
import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";

import { useLogout, useMe } from "@/features/auth/api/auth-queries";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/balances", label: "Balances" },
  { to: "/transactions", label: "Transactions" },
  { to: "/history", label: "History" },
  { to: "/bills", label: "Bills" },
  { to: "/budgets", label: "Budgets" },
  { to: "/subscriptions", label: "Subscriptions" },
  { to: "/recurring", label: "Recurring" },
  { to: "/import", label: "Import" },
  { to: "/categories", label: "Categories" },
];

/** Hamburger menu: the home screen's widgets are the main way around, this is the way to anywhere else. */
function MenuButton({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const logout = useLogout();
  const close = () => {
    setOpen(false);
  };

  return (
    <>
      <IconButton
        aria-label="Menu"
        aria-expanded={open}
        aria-controls="main-menu"
        onClick={() => {
          setOpen(true);
        }}
        className="bubble"
        sx={{ width: "3rem", height: "3rem" }}
      >
        <MenuIcon />
      </IconButton>
      <Dialog
        open={open}
        onClose={close}
        fullWidth
        maxWidth="xs"
        aria-label="Main menu"
        slots={{ transition: Zoom }}
        slotProps={{
          backdrop: {
            sx: { backdropFilter: "blur(0.6rem)", backgroundColor: "rgb(224 231 255 / 0.45)" },
          },
          paper: {
            id: "main-menu",
            sx: {
              background: "transparent",
              boxShadow: "none",
              overflow: "visible",
              alignItems: "center",
            },
          },
        }}
      >
        {/* A glass orb with the name, then every page as its own floating bubble. */}
        <div className="orb mb-6 flex size-32 flex-col items-center justify-center text-center">
          <span className="text-xs text-muted">Hello</span>
          <span className="max-w-full truncate px-3 text-lg font-bold">{name}</span>
        </div>
        <nav aria-label="Main" className="w-full">
          <ul className="grid grid-cols-2 gap-4">
            {NAV.map((item, i) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === "/"}
                  viewTransition
                  onClick={close}
                  style={{ animationDelay: `${String(i * 45)}ms` }}
                  className={({ isActive }) =>
                    `bubble bubble-pop flex h-16 items-center justify-center rounded-full! px-4 text-sm font-semibold transition-transform hover:scale-105 ${
                      isActive ? "text-brand-700 ring-2 ring-brand-600" : "text-ink"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
            <li className="col-span-2">
              <button
                type="button"
                onClick={() => {
                  logout.mutate();
                }}
                style={{ animationDelay: `${String(NAV.length * 45)}ms` }}
                className="bubble bubble-pop flex h-14 w-full items-center justify-center gap-2 rounded-full! text-sm font-semibold text-danger transition-transform hover:scale-105"
              >
                <LogoutIcon fontSize="small" />
                Log out
              </button>
            </li>
          </ul>
        </nav>
      </Dialog>
    </>
  );
}

/** Shared page frame (title + hamburger). Every route renders inside <Outlet />. */
export function RootLayout() {
  const { user } = useMe();
  const location = useLocation();
  const navigate = useNavigate();
  const onHome = location.pathname === "/";

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col gap-6 px-4 py-8 md:max-w-3xl lg:max-w-[62rem]">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {user && !onHome && (
            <IconButton
              aria-label="Back"
              className="bubble"
              onClick={() => {
                // A page opened directly (no history to go back to) falls back to Home.
                if (location.key === "default") void navigate("/", { viewTransition: true });
                else void navigate(-1);
              }}
              sx={{ width: "3rem", height: "3rem" }}
            >
              <ArrowBackIcon />
            </IconButton>
          )}
          <Typography
            component={Link}
            to="/"
            viewTransition
            variant="h6"
            sx={{
              fontWeight: 800,
              color: "text.primary",
              textDecoration: "none",
              letterSpacing: "-0.02em",
            }}
          >
            Personal Finance Tracker
          </Typography>
        </div>
        {user && <MenuButton name={user.name} />}
      </header>
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
    </div>
  );
}
