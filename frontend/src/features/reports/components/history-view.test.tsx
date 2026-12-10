import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderApp } from "@/testing/render-app";

const ok = (body: unknown) => ({ status: 200, body: { data: body } });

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

const food = {
  id: "food",
  name: "Food",
  parentId: null,
  direction: "OUT",
  color: "#EF4444",
  icon: "🍽",
  sortOrder: 0,
  isDefault: false,
};

const month = (m: string, expenses: number, netWorth: number | null) => ({
  month: m,
  from: `${m}-01`,
  to: `${m}-28`,
  income: 0,
  expenses,
  billed: expenses,
  netWorth,
  netWorthSource: netWorth === null ? null : ("recorded" as const),
  netWorthEdited: false,
  saved: 0,
  scheduledIncome: 0,
  scheduledFixed: 0,
  scheduled: [],
  byCategory: expenses > 0 ? [{ categoryId: "food", amount: expenses }] : [],
});

const base = {
  "GET /api/auth/me": ok(user),
  "GET /api/categories": ok([food]),
  "GET /api/balances/summary": ok({
    groups: [],
    totals: [],
    accounts: [
      {
        id: "bank",
        name: "Bank",
        kind: "BANK",
        currency: "JPY",
        archived: false,
        balance: 1,
        includeInTotal: true,
      },
    ],
  }),
  "GET /api/reports/history": ok({
    currency: "JPY",
    months: [month("2026-11", 4000, 90000), month("2026-12", 6000, 100000)],
  }),
};

describe("history", () => {
  it("shows a bubble per month, newest first, and opens one", async () => {
    renderApp("/history", base);
    const dec = await screen.findByRole("article", { name: /Dec 2026/ });
    expect(within(dec).getByText("¥6,000")).toBeInTheDocument();
    await userEvent.click(within(dec).getByRole("button", { expanded: false }));
    expect(within(dec).getByText("Came in")).toBeInTheDocument();
    expect(within(dec).getByText("Spending by category")).toBeInTheDocument();
  });

  it("switches what is tracked", async () => {
    renderApp("/history", base);
    await screen.findByRole("article", { name: /Dec 2026/ });
    await userEvent.click(screen.getByRole("button", { name: "Net worth" }));
    expect(
      within(screen.getByRole("article", { name: /Nov 2026/ })).getByText("¥90,000"),
    ).toBeInTheDocument();
  });

  it("back-fills a past month with a dated transaction", async () => {
    const { fetchMock } = renderApp("/history", {
      ...base,
      "POST /api/transactions": { status: 201, body: { data: {} } },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Add past spending" }));
    await userEvent.type(screen.getByLabelText(/Amount spent/), "12000");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST");
    const body = JSON.parse((post?.[1] as RequestInit).body as string) as Record<string, unknown>;
    expect(body).toMatchObject({
      accountId: "bank",
      amount: 12000,
      direction: "OUT",
      merchant: "Past spending",
    });
    expect(String(body.date)).toMatch(/^\d{4}-\d{2}-01$/);
  });
});
