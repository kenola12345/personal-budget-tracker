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

const category = (id: string, name: string, parentId: string | null = null) => ({
  id,
  name,
  parentId,
  direction: "OUT",
  color: "#EF4444",
  icon: "🍽",
  sortOrder: 0,
  isDefault: false,
});

const tx = (id: string, merchant: string, amount: number) => ({
  id,
  accountId: "card",
  direction: "OUT",
  amount,
  currency: "JPY",
  date: "2027-01-03",
  merchant,
  note: null,
  categoryId: "food",
  billId: "b1",
  tags: [],
  splits: [],
});

const overview = {
  statements: [
    {
      key: "k",
      bankAccountId: "bank",
      bankName: "横浜銀行",
      currency: "JPY",
      paymentDate: "2027-01-10",
      status: "UPCOMING",
      daysUntil: 3,
      total: 3000,
      transactionCount: 2,
      cards: [
        {
          billId: "b1",
          accountId: "card",
          accountName: "VISA",
          totalAmount: 3000,
          status: "UPCOMING",
        },
      ],
      divisions: [
        {
          categoryId: "food",
          amount: 3000,
          entries: [],
          children: [
            {
              categoryId: "cafe",
              amount: 3000,
              entries: [{ transaction: tx("t1", "Starbucks", 3000), amount: 3000 }],
              children: [],
            },
          ],
        },
      ],
    },
  ],
  manual: [],
};

const base = {
  "GET /api/auth/me": ok(user),
  "GET /api/balances/summary": ok({ groups: [], totals: [], accounts: [] }),
  "GET /api/categories": ok([category("food", "Food"), category("cafe", "Cafe", "food")]),
  "GET /api/transactions": ok([]),
};

describe("statement bubbles", () => {
  it("shows a combined statement bubble and opens it into category, subcategory and transaction", async () => {
    renderApp("/transactions", { ...base, "GET /api/statements": ok(overview) });
    const bubble = await screen.findByRole("article", { name: /横浜銀行 statement 2027-01-10/ });
    expect(within(bubble).getByText("¥3,000")).toBeInTheDocument();
    expect(within(bubble).getByText(/in 3 days/)).toBeInTheDocument();
    expect(within(bubble).queryByText("Cafe")).not.toBeInTheDocument();

    await userEvent.click(within(bubble).getByRole("button", { expanded: false }));
    const dialog = bubble;
    expect(within(dialog).getAllByText("Food").length).toBeGreaterThan(0);
    expect(within(dialog).getByText("Cafe")).toBeInTheDocument();
    expect(within(dialog).getByText("Starbucks")).toBeInTheDocument();
  });

  it("changes the debit date", async () => {
    const { fetchMock } = renderApp("/transactions", {
      ...base,
      "GET /api/statements": ok(overview),
      "PATCH /api/bills/b1": ok({}),
    });
    const bubble = await screen.findByRole("article", { name: /横浜銀行 statement/ });
    await userEvent.click(within(bubble).getByRole("button", { expanded: false }));
    const dialog = bubble;
    // The date opens in a modal calendar: pick the 27th and accept.
    await userEvent.click(within(dialog).getAllByRole("spinbutton")[0] as HTMLElement);
    await userEvent.click(await screen.findByRole("gridcell", { name: "27" }));
    await userEvent.click(screen.getByRole("button", { name: "OK" }));
    await userEvent.click(
      await within(dialog).findByRole("button", { name: "Save VISA debit date" }),
    );
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === "PATCH");
    expect(JSON.parse((patch?.[1] as RequestInit).body as string)).toEqual({
      paymentDate: "2027-01-27",
    });
  });

  it("shows an empty state", async () => {
    renderApp("/transactions", {
      ...base,
      "GET /api/statements": ok({ statements: [], manual: [] }),
    });
    expect(await screen.findByText(/Nothing here yet/)).toBeInTheDocument();
  });
});
