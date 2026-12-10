import { readFileSync } from "node:fs";

import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import { prisma } from "../src/lib/prisma.js";
import { app, resetDb, signedUpAgent } from "./helpers.js";

beforeEach(resetDb);

const sample = readFileSync(
  new URL("./fixtures/yokohama-visa-sample.txt", import.meta.url),
  "utf8",
);
type Agent = Awaited<ReturnType<typeof signedUpAgent>>;

type Division = {
  categoryId: string | null;
  amount: number;
  entries: unknown[];
  children: Division[];
};
type Overview = {
  statements: {
    bankName: string | null;
    paymentDate: string;
    total: number;
    transactionCount: number;
    cards: { billId: string; accountName: string }[];
    divisions: Division[];
  }[];
  manual: { month: string; spent: number; divisions: Division[]; transactionCount: number }[];
};

async function importInto(agent: Agent, card: string, paymentDate?: string) {
  const rows = (await agent.post("/api/imports/preview").send({ accountId: card, text: sample }))
    .body.data.rows as { index: number }[];
  return agent.post("/api/imports").send({
    accountId: card,
    text: sample,
    rows: rows.map((r) => ({ index: r.index, include: true })),
    ...(paymentDate && { paymentDate }),
  });
}

async function bankAndCard(agent: Agent, name: string, bank: string) {
  return (
    await agent.post("/api/accounts").send({
      kind: "CREDIT_CARD",
      name,
      initialBalance: -138_377,
      linkedAccountId: bank,
    })
  ).body.data.id as string;
}

const overview = async (agent: Agent) => (await agent.get("/api/statements")).body.data as Overview;

describe("statements", () => {
  it("requires login", async () => {
    await request(app).get("/api/statements").expect(401);
  });

  it("combines two cards paid from the same bank on the same day into one statement", async () => {
    const agent = await signedUpAgent();
    const bank = (
      await agent.post("/api/accounts").send({ kind: "BANK", name: "横浜銀行", initialBalance: 1 })
    ).body.data.id as string;
    const a = await bankAndCard(agent, "VISA A", bank);
    const b = await bankAndCard(agent, "VISA B", bank);
    await importInto(agent, a, "2027-01-10").then((r) => {
      expect(r.status).toBe(201);
    });
    await importInto(agent, b, "2027-01-10").then((r) => {
      expect(r.status).toBe(201);
    });

    const { statements } = await overview(agent);
    expect(statements).toHaveLength(1);
    const [s] = statements;
    expect(s?.bankName).toBe("横浜銀行");
    expect(s?.paymentDate).toBe("2027-01-10");
    expect(s?.cards.map((c) => c.accountName).sort()).toEqual(["VISA A", "VISA B"]);
    expect(s?.total).toBe(138_377 * 2);
  });

  it("keeps different debit days separate, and divisions add up to the card bill", async () => {
    const agent = await signedUpAgent();
    const bank = (
      await agent.post("/api/accounts").send({ kind: "BANK", name: "Bank", initialBalance: 1 })
    ).body.data.id as string;
    const a = await bankAndCard(agent, "A", bank);
    const b = await bankAndCard(agent, "B", bank);
    await importInto(agent, a, "2027-01-10");
    await importInto(agent, b, "2027-02-10");

    const { statements } = await overview(agent);
    expect(statements).toHaveLength(2);
    for (const s of statements) {
      expect(s.transactionCount).toBeGreaterThan(0);
      expect(s.divisions.reduce((t, d) => t + d.amount, 0)).toBe(s.total);
    }
  });

  it("nests subcategories inside their parent division", async () => {
    const agent = await signedUpAgent();
    const bank = (
      await agent.post("/api/accounts").send({ kind: "BANK", name: "Bank", initialBalance: 1 })
    ).body.data.id as string;
    const card = await bankAndCard(agent, "A", bank);
    await importInto(agent, card, "2027-01-10");
    const cats = (await agent.get("/api/categories")).body.data as {
      id: string;
      parentId: string | null;
    }[];
    const parent = cats.find((c) => c.parentId === null);
    const child = await agent
      .post("/api/categories")
      .send({ name: "Sub", parentId: parent?.id, direction: "OUT" });
    expect(child.status).toBe(201);
    const tx = (await agent.get("/api/transactions?limit=1")).body.data[0] as { id: string };
    await agent
      .patch(`/api/transactions/${tx.id}`)
      .send({ categoryId: child.body.data.id })
      .expect(200);

    const { statements } = await overview(agent);
    const top = statements[0]?.divisions.find((d) => d.categoryId === parent?.id);
    expect(top?.children.map((c) => c.categoryId)).toContain(child.body.data.id);
    expect(statements[0]?.divisions.reduce((t, d) => t + d.amount, 0)).toBe(statements[0]?.total);
  });

  it("groups transactions that did not come from a statement by month", async () => {
    const agent = await signedUpAgent();
    const bank = (
      await agent.post("/api/accounts").send({ kind: "BANK", name: "Bank", initialBalance: 1 })
    ).body.data.id as string;
    const today = new Date().toISOString().slice(0, 10);
    await agent
      .post("/api/transactions")
      .send({ accountId: bank, direction: "OUT", amount: 500, date: today, merchant: "Cafe" })
      .expect(201);

    const { manual, statements } = await overview(agent);
    expect(statements).toHaveLength(0);
    expect(manual[0]?.month).toBe(today.slice(0, 7));
    expect(manual[0]?.spent).toBe(500);
  });

  it("is per user", async () => {
    const agent = await signedUpAgent();
    const bank = (
      await agent.post("/api/accounts").send({ kind: "BANK", name: "Bank", initialBalance: 1 })
    ).body.data.id as string;
    const card = await bankAndCard(agent, "A", bank);
    await importInto(agent, card, "2027-01-10");
    const other = await signedUpAgent("other@example.com");
    expect((await overview(other)).statements).toHaveLength(0);
  });
});

describe("changing the debit date", () => {
  it("moves the bill and rejects bad input, paid bills and clashes", async () => {
    const agent = await signedUpAgent();
    const bank = (
      await agent.post("/api/accounts").send({ kind: "BANK", name: "Bank", initialBalance: 1 })
    ).body.data.id as string;
    const card = await bankAndCard(agent, "A", bank);
    await importInto(agent, card, "2027-01-10");
    const [bill] = (await agent.get("/api/bills")).body.data as { id: string }[];

    await agent
      .patch(`/api/bills/${bill?.id ?? ""}`)
      .send({ paymentDate: "nope" })
      .expect(400);
    const ok = await agent
      .patch(`/api/bills/${bill?.id ?? ""}`)
      .send({ paymentDate: "2027-01-27" });
    expect(ok.status).toBe(200);
    expect(ok.body.data.paymentDate).toBe("2027-01-27");

    // Importing the same text twice is refused, so create the second bill directly.
    const { id: _id, ...rest } = await prisma.bill.findFirstOrThrow({ where: { id: bill?.id } });
    await prisma.bill.create({ data: { ...rest, paymentDate: new Date("2027-03-10T00:00:00Z") } });
    const clash = await agent
      .patch(`/api/bills/${bill?.id ?? ""}`)
      .send({ paymentDate: "2027-03-10" });
    expect(clash.status).toBe(409);
    expect(clash.body.error.code).toBe("BILL_DATE_TAKEN");

    await agent
      .post(`/api/bills/${bill?.id ?? ""}/pay`)
      .send({})
      .expect(200);
    await agent
      .patch(`/api/bills/${bill?.id ?? ""}`)
      .send({ paymentDate: "2027-01-28" })
      .expect(409);
  });

  it("is per user", async () => {
    const agent = await signedUpAgent();
    const bank = (
      await agent.post("/api/accounts").send({ kind: "BANK", name: "Bank", initialBalance: 1 })
    ).body.data.id as string;
    const card = await bankAndCard(agent, "A", bank);
    await importInto(agent, card, "2027-01-10");
    const [bill] = (await agent.get("/api/bills")).body.data as { id: string }[];
    const other = await signedUpAgent("other@example.com");
    await other
      .patch(`/api/bills/${bill?.id ?? ""}`)
      .send({ paymentDate: "2027-01-12" })
      .expect(404);
  });
});

describe("importing an old statement", () => {
  it("records it as already paid in the past, without touching the balances", async () => {
    const agent = await signedUpAgent();
    const bank = (
      await agent.post("/api/accounts").send({ kind: "BANK", name: "Bank", initialBalance: 500000 })
    ).body.data.id as string;
    const card = (
      await agent
        .post("/api/accounts")
        .send({ kind: "CREDIT_CARD", name: "VISA", initialBalance: 0, linkedAccountId: bank })
    ).body.data.id as string;
    const rows = (await agent.post("/api/imports/preview").send({ accountId: card, text: sample }))
      .body.data.rows as { index: number }[];
    await agent
      .post("/api/imports")
      .send({
        accountId: card,
        text: sample,
        paymentDate: "2026-03-10",
        alreadyPaid: true,
        rows: rows.map((r) => ({ index: r.index, include: true })),
      })
      .expect(201);
    const bills = (await agent.get("/api/bills").expect(200)).body.data as {
      status: string;
      paymentDate: string;
    }[];
    expect(bills[0]?.status).toBe("PAID");
    expect(bills[0]?.paymentDate).toBe("2026-03-10");
    const accounts = (await agent.get("/api/accounts").expect(200)).body.data as {
      id: string;
      balance: number;
    }[];
    expect(accounts.find((a) => a.id === bank)?.balance).toBe(500000);
  });
});
