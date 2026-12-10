import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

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

const account = (
  id: string,
  name: string,
  kind: string,
  linkedAccountId: string | null = null,
) => ({
  id,
  name,
  kind,
  currency: "JPY",
  archived: false,
  groupId: null,
  customKindLabel: null,
  institution: null,
  color: "#8B5CF6",
  icon: "💳",
  sortOrder: 0,
  includeInTotal: true,
  includeInForecast: true,
  linkedAccountId,
  closingDay: null,
  paymentDay: null,
  balance: null,
  balanceAt: null,
});

const bill = (over: object) => ({
  id: "b1",
  accountId: "card",
  accountName: "VISA",
  currency: "JPY",
  linkedAccountId: "bank",
  paymentDate: "2026-12-10",
  totalAmount: 138377,
  status: "UPCOMING",
  daysUntil: 15,
  paidAt: null,
  byCategory: [
    { key: "c1", amount: 100000 },
    { key: null, amount: 38377 },
  ],
  byMerchant: [{ key: "VONS #2154", amount: 35703 }],
  ...over,
});

const api = (bills: object[], linked = true) => ({
  "GET /api/auth/me": { status: 200, body: { data: user } },
  "GET /api/balances/summary": {
    status: 200,
    body: {
      data: {
        groups: [],
        totals: [],
        accounts: [
          account("bank", "横浜銀行", "BANK"),
          account("card", "VISA", "CREDIT_CARD", linked ? "bank" : null),
        ],
      },
    },
  },
  "GET /api/categories": {
    status: 200,
    body: {
      data: [
        {
          id: "c1",
          parentId: null,
          name: "Food",
          color: "#F97316",
          icon: "🍽️",
          direction: "OUT",
          sortOrder: 0,
        },
      ],
    },
  },
  "GET /api/bills": { status: 200, body: { data: bills } },
});

describe("bills page", () => {
  it("shows amount due, payment date, countdown and the breakdown", async () => {
    renderApp("/bills", api([bill({})]));
    expect(await screen.findByText("¥138,377")).toBeInTheDocument();
    expect(screen.getByText(/2026-12-10 · Due in 15 days/)).toBeInTheDocument();
    expect(screen.getByText("Upcoming")).toBeInTheDocument();
    expect(screen.getByText("Food")).toBeInTheDocument();
    expect(screen.getByText("Uncategorised")).toBeInTheDocument();
    expect(screen.getByText("VONS #2154")).toBeInTheDocument();
  });

  it("flags an overdue bill", async () => {
    renderApp("/bills", api([bill({ status: "OVERDUE", daysUntil: -3 })]));
    expect(await screen.findByText("Overdue")).toBeInTheDocument();
    expect(screen.getByText(/3 days overdue/)).toBeInTheDocument();
  });

  it("marks a bill paid from the linked bank after confirming", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const { fetchMock } = renderApp("/bills", {
      ...api([bill({})]),
      "POST /api/bills/b1/pay": {
        status: 200,
        body: { data: bill({ status: "PAID", paidAt: "2026-12-10T00:00:00.000Z" }) },
      },
    });
    await userEvent.click(
      await screen.findByRole("button", { name: "Mark as paid (from 横浜銀行)" }),
    );
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining("¥138,377 from 横浜銀行"));
    const posts = fetchMock.mock.calls.filter(([url]) => (url).endsWith("/bills/b1/pay"));
    expect(posts).toHaveLength(1);
  });

  it("asks which account pays when none is linked", async () => {
    renderApp("/bills", api([bill({ linkedAccountId: null })], false));
    const button = await screen.findByRole("button", { name: "Mark as paid" });
    expect(button).toBeDisabled();
    await userEvent.selectOptions(screen.getByLabelText("Pay from"), "bank");
    expect(button).toBeEnabled();
  });

  it("shows the empty state", async () => {
    renderApp("/bills", api([]));
    expect(await screen.findByText(/No bills yet/)).toBeInTheDocument();
  });
});
