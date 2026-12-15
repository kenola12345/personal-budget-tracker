import type { RouteObject } from "react-router";

import { RootLayout } from "./root-layout";
import { GuestOnly, RequireAuth } from "./route-guards";
import { BalancesPage } from "./routes/balances-page";
import { BillsPage } from "./routes/bills-page";
import { BudgetsPage } from "./routes/budgets-page";
import { CategoriesPage } from "./routes/categories-page";
import { DashboardPage } from "./routes/dashboard-page";
import { HistoryPage } from "./routes/history-page";
import { ImportPage } from "./routes/import-page";
import { LoginPage } from "./routes/login-page";
import { NotFoundPage } from "./routes/not-found-page";
import { PastStatementsPage } from "./routes/past-statements-page";
import { RecurringPage } from "./routes/recurring-page";
import { SubscriptionsPage } from "./routes/subscriptions-page";
import { TransactionsPage } from "./routes/transactions-page";

/** All routes in one place. Add a page: create it in routes/, add one line here. */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      { element: <GuestOnly />, children: [{ path: "/login", element: <LoginPage /> }] },
      {
        element: <RequireAuth />,
        children: [
          { path: "/", element: <DashboardPage /> },
          { path: "/balances", element: <BalancesPage /> },
          { path: "/transactions", element: <TransactionsPage /> },
          { path: "/history", element: <HistoryPage /> },
          { path: "/budgets", element: <BudgetsPage /> },
          { path: "/subscriptions", element: <SubscriptionsPage /> },
          { path: "/statements/past", element: <PastStatementsPage /> },
          { path: "/bills", element: <BillsPage /> },
          { path: "/recurring", element: <RecurringPage /> },
          { path: "/import", element: <ImportPage /> },
          { path: "/categories", element: <CategoriesPage /> },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
