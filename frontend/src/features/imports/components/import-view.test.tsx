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

const row = (index: number, over: object) => ({
  index,
  date: "2026-10-18",
  merchant: "JR東日本",
  merchantRaw: "ＪＲ東日本",
  amount: 1200,
  paymentType: "ONE_TIME",
  installmentNo: null,
  installmentTotal: null,
  originalAmount: null,
  originalCurrency: null,
  fxRate: null,
  fxDate: null,
  sourceFlag: "#",
  noteFlag: null,
  suggestedCategoryId: null,
  suggestedTags: [],
  isDuplicate: false,
  ...over,
});

const base = {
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
            name: "Visa",
            currency: "JPY",
            archived: false,
            groupId: null,
            kind: "CREDIT_CARD",
            customKindLabel: null,
            institution: null,
            color: "#8B5CF6",
            icon: "💳",
            sortOrder: 0,
            includeInTotal: true,
            includeInForecast: true,
            balance: null,
            balanceAt: null,
          },
        ],
      },
    },
  },
  "GET /api/categories": { status: 200, body: { data: [] } },
};

const preview = (over: object) => ({
  status: 200,
  body: {
    data: {
      format: "yokohama-visa",
      cardName: "横浜バンクカード VISA",
      paymentDate: "2026-12-10",
      statementTotal: 2700,
      rowsTotal: 2700,
      difference: 0,
      alreadyImported: false,
      rows: [row(0, {}), row(1, { merchant: "SPOTIFY", amount: 1500, isDuplicate: true })],
      ...over,
    },
  },
});

async function pasteAndPreview() {
  await userEvent.type(await screen.findByLabelText("Statement text"), "statement");
  await userEvent.click(screen.getByRole("button", { name: "Preview" }));
}

describe("import page", () => {
  it("shows matching totals and leaves duplicates unticked", async () => {
    renderApp("/import", { ...base, "POST /api/imports/preview": preview({}) });
    await pasteAndPreview();
    expect(await screen.findByText("Totals match ✓")).toBeInTheDocument();
    expect(screen.getByLabelText("Import JR東日本")).toBeChecked();
    expect(screen.getByLabelText("Import SPOTIFY")).not.toBeChecked();
    expect(screen.getByText("Duplicate")).toBeInTheDocument();
    expect(screen.getByText("1 of 2 rows selected (¥1,200)")).toBeInTheDocument();
  });

  it("highlights a total mismatch", async () => {
    renderApp("/import", {
      ...base,
      "POST /api/imports/preview": preview({ statementTotal: 3000, difference: -300 }),
    });
    await pasteAndPreview();
    expect(await screen.findByRole("alert")).toHaveTextContent("Totals differ by ¥300");
  });

  it("shows the server's message for an unsupported format", async () => {
    renderApp("/import", {
      ...base,
      "POST /api/imports/preview": {
        status: 422,
        body: {
          error: {
            code: "UNSUPPORTED_FORMAT",
            message: "This statement format isn't supported yet",
          },
        },
      },
    });
    await pasteAndPreview();
    expect(await screen.findByRole("alert")).toHaveTextContent("isn't supported yet");
  });

  it("blocks saving a statement that was already imported", async () => {
    renderApp("/import", {
      ...base,
      "POST /api/imports/preview": preview({ alreadyImported: true }),
    });
    await pasteAndPreview();
    expect(await screen.findByText(/already imported/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Import \d+ transactions/ })).toBeDisabled();
  });
});
