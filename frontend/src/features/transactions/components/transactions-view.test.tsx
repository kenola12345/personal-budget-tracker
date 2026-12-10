import { screen } from "@testing-library/react";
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

const category = (over: object) => ({
  parentId: null,
  color: "#F97316",
  icon: "🍽️",
  sortOrder: 0,
  ...over,
});

const api = {
  "GET /api/statements": { status: 200, body: { data: { statements: [], manual: [] } } },
  "GET /api/auth/me": { status: 200, body: { data: user } },
  "GET /api/balances/summary": {
    status: 200,
    body: {
      data: {
        groups: [],
        totals: [],
        accounts: [
          {
            id: "a1",
            name: "Bank",
            currency: "JPY",
            archived: false,
            groupId: null,
            kind: "BANK",
            customKindLabel: null,
            institution: null,
            color: "#8B5CF6",
            icon: "🏦",
            sortOrder: 0,
            includeInTotal: true,
            includeInForecast: true,
            balance: 0,
            balanceAt: null,
          },
        ],
      },
    },
  },
  "GET /api/categories": {
    status: 200,
    body: {
      data: [
        category({ id: "c1", name: "Groceries", direction: "OUT" }),
        category({ id: "c2", name: "Books", direction: "OUT" }),
      ],
    },
  },
};

describe("transactions page", () => {
  it("lists transactions: money out as minus, money in as plus", async () => {
    renderApp("/transactions", {
      ...api,
      "GET /api/transactions": {
        status: 200,
        body: {
          data: [
            {
              id: "t1",
              accountId: "a1",
              currency: "JPY",
              date: "2026-10-18",
              merchant: "まいばすけっと",
              amount: 1280,
              direction: "OUT",
              categoryId: "c1",
              paymentType: "ONE_TIME",
              installmentNo: null,
              installmentTotal: null,
              originalAmount: null,
              originalCurrency: null,
              fxRate: null,
              fxDate: null,
              tags: ["trip"],
              note: null,
              splits: [],
            },
            {
              id: "t2",
              accountId: "a1",
              currency: "JPY",
              date: "2026-10-25",
              merchant: "Salary",
              amount: 300000,
              direction: "IN",
              categoryId: null,
              paymentType: "ONE_TIME",
              installmentNo: null,
              installmentTotal: null,
              originalAmount: null,
              originalCurrency: null,
              fxRate: null,
              fxDate: null,
              tags: [],
              note: null,
              splits: [],
            },
          ],
        },
      },
    });
    expect(await screen.findByText("まいばすけっと")).toBeInTheDocument();
    expect(screen.getByText(/−.*1,280/)).toBeInTheDocument();
    expect(screen.getByText(/\+.*300,000/)).toBeInTheDocument();
    expect(screen.getByText("#trip")).toBeInTheDocument();
  });

  it("shows the empty state", async () => {
    renderApp("/transactions", {
      ...api,
      "GET /api/transactions": { status: 200, body: { data: [] } },
    });
    expect(await screen.findByText("No transactions yet.")).toBeInTheDocument();
  });

  it("blocks a split whose parts don't add up, without calling the API", async () => {
    const { fetchMock } = renderApp("/transactions", {
      ...api,
      "GET /api/transactions": { status: 200, body: { data: [] } },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Add transaction" }));
    await userEvent.type(screen.getByLabelText("Merchant"), "Supermarket");
    await userEvent.type(screen.getByLabelText(/^Amount/), "3000");
    await userEvent.click(screen.getByRole("button", { name: "Split across categories" }));
    await userEvent.selectOptions(screen.getByLabelText("Part 1 category"), "c1");
    await userEvent.type(screen.getByLabelText("Part 1 amount"), "1000");
    await userEvent.selectOptions(screen.getByLabelText("Part 2 category"), "c2");
    await userEvent.type(screen.getByLabelText("Part 2 amount"), "1000");
    await userEvent.click(screen.getByRole("button", { name: "Add transaction" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Split parts must add up");
    const posts = fetchMock.mock.calls.filter(([, init]) => init?.method === "POST");
    expect(posts).toHaveLength(0);
  });
});
