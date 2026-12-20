import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderApp } from "@/testing/render-app";

const me = {
  status: 200,
  body: {
    data: {
      id: "u1",
      email: "a@example.com",
      name: "A",
      role: "USER",
      language: "ja",
      mainCurrency: "JPY",
      monthStartDay: 1,
      theme: "auto",
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  },
};

const overview = {
  month: "2026-10",
  from: "2026-10-01",
  to: "2026-10-31",
  today: "2026-10-20",
  totalBalance: 1980000,
  accounts: [
    {
      id: "a1",
      name: "Yokohama",
      kind: "CHECKING",
      balance: 480000,
      updatedAt: "2026-10-01T00:00:00.000Z",
    },
    {
      id: "a2",
      name: "Savings",
      kind: "SAVINGS",
      balance: 1500000,
      updatedAt: "2026-10-01T00:00:00.000Z",
    },
  ],
  income: 300000,
  spent: 4428,
  saved: 295572,
  days: [
    { date: "2026-10-12", spent: 3932, income: 0, count: 1, categories: ["delivery"] },
    { date: "2026-10-25", spent: 0, income: 300000, count: 0, categories: [] },
  ],
  byCategory: [{ category: "delivery", amount: 3932, count: 1 }],
  topMerchants: [{ merchant: "Uber Eats", amount: 3932, count: 1 }],
  habits: [
    { category: "delivery", amount: 3932, count: 1 },
    { category: "convenience", amount: 496, count: 1 },
    { category: "cafe", amount: 0, count: 0 },
    { category: "eating-out", amount: 0, count: 0 },
  ],
  littleBuys: { count: 1, amount: 496 },
  biggestDay: { date: "2026-10-12", amount: 3932 },
  weekdays: [0, 3932, 0, 0, 496, 0, 0],
  perDay: 221,
  months: [{ month: "2026-10", income: 300000, spent: 4428 }],
};

const expenses = [
  {
    id: "e1",
    date: "2026-10-12",
    merchant: "Uber Eats",
    amount: 3932,
    source: "PAYPAY",
    category: "delivery",
    note: null,
  },
];

const api = {
  "GET /api/auth/me": me,
  "GET /api/overview": { status: 200, body: { data: overview } },
  "GET /api/expenses": { status: 200, body: { data: expenses } },
  "GET /api/incomes": { status: 200, body: { data: [] } },
};

describe("home", () => {
  it("shows the total you have big, the month totals and the habits", async () => {
    renderApp("/?month=2026-10", api);
    expect(await screen.findByTestId("total-balance")).toHaveTextContent("1,980,000");
    const summary = screen.getByRole("region", { name: "This month" });
    expect(within(summary).getByText(/300,000/)).toBeInTheDocument();
    expect(within(summary).getByText("Saved")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Habits to watch" })).toHaveTextContent("Delivery");
  });

  it("opens a day from the calendar and lists what was spent", async () => {
    renderApp("/?month=2026-10", api);
    await userEvent.click(await screen.findByRole("button", { name: /Oct 12: spent/ }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("Uber Eats")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Edit Uber Eats" })).toBeInTheDocument();
  });

  it("is a calm empty state for a new user", async () => {
    renderApp("/", {
      ...api,
      "GET /api/overview": {
        status: 200,
        body: {
          data: {
            ...overview,
            totalBalance: 0,
            accounts: [],
            income: 0,
            spent: 0,
            saved: 0,
            days: [],
            habits: [],
          },
        },
      },
    });
    expect(await screen.findByText(/Add your bank, savings or cash/)).toBeInTheDocument();
  });
});

describe("add", () => {
  it("asks for a statement before importing and shows the result after", async () => {
    renderApp("/add", {
      "GET /api/auth/me": me,
      "POST /api/imports": {
        status: 201,
        body: {
          data: {
            source: "PAYPAY",
            found: 3,
            added: 2,
            skipped: 1,
            addedAmount: 4428,
            firstDate: "2026-10-02",
            lastDate: "2026-10-28",
          },
        },
      },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Import" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Paste the statement first");

    await userEvent.type(screen.getByLabelText("Paste here"), "2026/10/2 x");
    await userEvent.click(screen.getByRole("button", { name: "Import" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Added 2 from PayPay card");
    expect(screen.getByRole("status")).toHaveTextContent("1 were already in");
  });
});
