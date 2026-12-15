import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderApp } from "@/testing/render-app";

const user = {
  id: "u1",
  email: "a@example.com",
  name: "Alice",
  role: "USER",
  language: "en",
  mainCurrency: "JPY",
  monthStartDay: 1,
  theme: "auto",
  createdAt: "2026-01-01T00:00:00.000Z",
};

const empty = (body: unknown) => ({ status: 200, body: { data: body } });

/** Every endpoint a default dashboard touches, all empty. */
const base = {
  "GET /api/auth/me": empty(user),
  "GET /api/balances/summary": empty({
    groups: [],
    totals: [{ currency: "JPY", amount: 1240500 }],
    accounts: [],
  }),
  "GET /api/bills": empty([]),
  "GET /api/recurring": empty([]),
  "GET /api/categories": empty([]),
  "GET /api/transactions": empty([]),
  "GET /api/reports/monthly": empty({
    month: "2026-12",
    from: "",
    to: "",
    currency: "JPY",
    income: 0,
    expenses: 0,
    byCategory: [],
  }),
  "GET /api/reports/forecast": empty({
    currency: "JPY",
    month: "2026-12",
    from: "2026-12-01",
    to: "2026-12-31",
    today: "2026-12-10",
    daysLeft: 22,
    income: [],
    incomeTotal: 300000,
    fixed: [],
    fixedTotal: 100000,
    bills: [],
    billsTotal: 50000,
    savingsGoal: 0,
    budget: 150000,
    spentSoFar: 0,
    remaining: 150000,
    perDay: 6818,
    projectedSavings: 0,
  }),
  "GET /api/budgets/progress": empty({
    month: "2026-12",
    from: "2026-12-01",
    to: "2026-12-31",
    budgets: [],
  }),
  "GET /api/reports/history": empty({ currency: "JPY", months: [] }),
  "GET /api/reports/trend": empty({
    currency: "JPY",
    points: [{ month: "2026-12", income: 0, expenses: 0 }],
  }),
};

describe("widget dashboard", () => {
  it("shows the default layout to a user who never saved one", async () => {
    renderApp("/", { ...base, "GET /api/layouts/dashboard": empty({ items: null }) });
    for (const title of [
      "Left to spend",
      "Owed this month",
      "Net worth",
      "Next payments",
      "Spending by category",
    ]) {
      expect(await screen.findByRole("region", { name: title })).toBeInTheDocument();
    }
    expect(
      within(screen.getByRole("region", { name: "Net worth" })).getByText("¥1,240,500"),
    ).toBeInTheDocument();
  });

  it("shows the saved layout instead of the default", async () => {
    renderApp("/", {
      ...base,
      "GET /api/layouts/dashboard": empty({
        items: [{ id: "w1", type: "net-worth", size: "medium", settings: {} }],
      }),
    });
    expect(await screen.findByRole("region", { name: "Net worth" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Next payments" })).not.toBeInTheDocument();
  });

  it("edits: remove, resize and add a widget, then saves the order with Done", async () => {
    const { fetchMock } = renderApp("/", {
      ...base,
      "GET /api/layouts/dashboard": empty({
        items: [
          { id: "w1", type: "net-worth", size: "small", settings: {} },
          { id: "w2", type: "owed-this-month", size: "small", settings: {} },
        ],
      }),
      "PUT /api/layouts/dashboard": empty({ items: [] }),
    });
    await userEvent.click(await screen.findByRole("button", { name: "Edit" }));

    await userEvent.click(screen.getByRole("button", { name: "Remove Owed this month" }));
    expect(screen.queryByRole("region", { name: "Owed this month" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Net worth large" }));
    await userEvent.click(screen.getByRole("button", { name: "Add a widget" }));
    const dialog = screen.getByRole("dialog", { name: "Add a widget" });
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Add Quick actions (Medium)" }),
    );
    expect(await screen.findByRole("region", { name: "Quick actions" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === "PUT");
    const body = JSON.parse((put?.[1] as RequestInit).body as string) as {
      items: { type: string; size: string }[];
    };
    expect(body.items.map((i) => [i.type, i.size])).toEqual([
      ["net-worth", "large"],
      ["quick-actions", "medium"],
    ]);
    expect(await screen.findByRole("button", { name: "Edit" })).toBeInTheDocument();
  });

  it("Cancel throws the edits away without saving", async () => {
    const { fetchMock } = renderApp("/", {
      ...base,
      "GET /api/layouts/dashboard": empty({
        items: [{ id: "w1", type: "net-worth", size: "small", settings: {} }],
      }),
    });
    await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
    await userEvent.click(screen.getByRole("button", { name: "Remove Net worth" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(await screen.findByRole("region", { name: "Net worth" })).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "PUT")).toBe(false);
  });

  it("offers the account choice only on the widget that has settings", async () => {
    renderApp("/", {
      ...base,
      "GET /api/layouts/dashboard": empty({
        items: [
          { id: "w1", type: "net-worth", size: "small", settings: {} },
          { id: "w2", type: "account-balance", size: "small", settings: {} },
        ],
      }),
    });
    await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
    expect(screen.getAllByRole("button", { name: /settings$/ })).toHaveLength(1);
    expect(screen.getByText("Choose an account in the widget settings")).toBeInTheDocument();
  });

  it("shows an empty state when every widget is removed", async () => {
    renderApp("/", { ...base, "GET /api/layouts/dashboard": empty({ items: [] }) });
    expect(await screen.findByText(/home screen is empty/)).toBeInTheDocument();
  });
});
