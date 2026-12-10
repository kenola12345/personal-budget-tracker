import { screen } from "@testing-library/react";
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

const account = (over: object) => ({
  groupId: null,
  kind: "BANK",
  customKindLabel: null,
  institution: null,
  color: "#8B5CF6",
  icon: "🏦",
  includeInTotal: true,
  includeInForecast: true,
  archived: false,
  balanceAt: null,
  ...over,
});

describe("balances page", () => {
  it("shows one total per currency and never mixes them", async () => {
    renderApp("/balances", {
      "GET /api/auth/me": { status: 200, body: { data: user } },
      "GET /api/balances/summary": {
        status: 200,
        body: {
          data: {
            groups: [],
            totals: [
              { currency: "JPY", amount: 1240500 },
              { currency: "USD", amount: 245000 },
            ],
            accounts: [
              account({
                id: "1",
                name: "横浜銀行",
                currency: "JPY",
                balance: 1240500,
                sortOrder: 0,
              }),
              account({ id: "2", name: "US bank", currency: "USD", balance: 245000, sortOrder: 1 }),
            ],
          },
        },
      },
    });
    const totals = await screen.findByRole("region", { name: "Totals" });
    expect(totals).toHaveTextContent("¥1,240,500");
    expect(totals).toHaveTextContent("$2,450.00");
    expect(screen.getByRole("button", { name: "Reorder US bank" })).toBeInTheDocument();
  });

  it("shows an empty state", async () => {
    renderApp("/balances", {
      "GET /api/auth/me": { status: 200, body: { data: user } },
      "GET /api/balances/summary": {
        status: 200,
        body: { data: { groups: [], totals: [{ currency: "JPY", amount: 0 }], accounts: [] } },
      },
    });
    expect(await screen.findByText(/No accounts yet/)).toBeInTheDocument();
  });
});
