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

/** A bank (¥1,000,000), a card owing ¥138,377, and the imported statement's bill. */
async function setup(agent: Agent, link = true) {
  const bank = (
    await agent
      .post("/api/accounts")
      .send({ kind: "BANK", name: "横浜銀行", initialBalance: 1_000_000 })
  ).body.data.id as string;
  const card = (
    await agent.post("/api/accounts").send({
      kind: "CREDIT_CARD",
      name: "VISA",
      initialBalance: -138_377,
      ...(link && { linkedAccountId: bank }),
    })
  ).body.data.id as string;
  const rows = (await agent.post("/api/imports/preview").send({ accountId: card, text: sample }))
    .body.data.rows as { index: number }[];
  await agent
    .post("/api/imports")
    .send({
      accountId: card,
      text: sample,
      rows: rows.map((r) => ({ index: r.index, include: true })),
    })
    .expect(201);
  const bill = (await agent.get("/api/bills")).body.data[0] as { id: string };
  return { bank, card, billId: bill.id };
}

const latest = async (accountId: string) =>
  (
    await prisma.balanceSnapshot.findFirstOrThrow({
      where: { accountId },
      orderBy: { takenAt: "desc" },
    })
  ).amount;

describe("bills", () => {
  it("requires login", async () => {
    await request(app).get("/api/bills").expect(401);
    await request(app).get("/api/recurring").expect(401);
  });

  it("lists the imported bill with amount, date, status and breakdowns", async () => {
    const agent = await signedUpAgent();
    await setup(agent);
    const [bill] = (await agent.get("/api/bills")).body.data as {
      totalAmount: number;
      paymentDate: string;
      status: string;
      accountName: string;
      byCategory: { amount: number }[];
      byMerchant: { key: string; amount: number }[];
    }[];
    expect(bill).toMatchObject({
      totalAmount: 138377,
      paymentDate: "2026-12-10",
      accountName: "VISA",
    });
    // 2026-12-10 is the test's "today" only by coincidence of the sample: just assert it is not paid.
    expect(["UPCOMING", "OVERDUE"]).toContain(bill?.status);
    expect(bill?.byCategory.reduce((s, c) => s + c.amount, 0)).toBe(138377);
    expect(bill?.byMerchant.length).toBeLessThanOrEqual(5);
    expect(bill?.byMerchant[0]?.amount).toBeGreaterThanOrEqual(bill?.byMerchant[1]?.amount ?? 0);
  });

  it("marks a bill paid: lowers the linked bank balance and clears the card's owed amount", async () => {
    const agent = await signedUpAgent();
    const { bank, card, billId } = await setup(agent);
    const res = await agent.post(`/api/bills/${billId}/pay`).send({}).expect(200);
    expect(res.body.data.status).toBe("PAID");
    expect(res.body.data.paidAt).not.toBeNull();
    expect(await latest(bank)).toBe(1_000_000 - 138_377);
    expect(await latest(card)).toBe(0);
    expect(((await agent.get("/api/bills?status=PAID")).body.data as unknown[]).length).toBe(1);
  });

  it("refuses to pay twice and leaves the balance alone", async () => {
    const agent = await signedUpAgent();
    const { bank, billId } = await setup(agent);
    await agent.post(`/api/bills/${billId}/pay`).send({}).expect(200);
    const again = await agent.post(`/api/bills/${billId}/pay`).send({}).expect(409);
    expect(again.body.error.code).toBe("BILL_ALREADY_PAID");
    expect(await latest(bank)).toBe(1_000_000 - 138_377);
  });

  it("needs a paying account: none linked -> 400, or choose one when paying", async () => {
    const agent = await signedUpAgent();
    const { bank, billId } = await setup(agent, false);
    const res = await agent.post(`/api/bills/${billId}/pay`).send({}).expect(400);
    expect(res.body.error.details[0].field).toBe("fromAccountId");
    await agent.post(`/api/bills/${billId}/pay`).send({ fromAccountId: bank }).expect(200);
    expect(await latest(bank)).toBe(1_000_000 - 138_377);
  });

  it("won't pay from a card or an account in another currency", async () => {
    const agent = await signedUpAgent();
    const { card, billId } = await setup(agent, false);
    await agent.post(`/api/bills/${billId}/pay`).send({ fromAccountId: card }).expect(400);
    const usd = (
      await agent.post("/api/accounts").send({ kind: "BANK", name: "US", currency: "USD" })
    ).body.data.id as string;
    await agent.post(`/api/bills/${billId}/pay`).send({ fromAccountId: usd }).expect(400);
  });

  it("validates the linked bank on the card", async () => {
    const agent = await signedUpAgent();
    const bank = (await agent.post("/api/accounts").send({ kind: "BANK", name: "B" })).body.data
      .id as string;
    const card = (await agent.post("/api/accounts").send({ kind: "CREDIT_CARD", name: "C" })).body
      .data.id as string;
    await agent.patch(`/api/accounts/${card}`).send({ linkedAccountId: bank }).expect(200);
    await agent.patch(`/api/accounts/${card}`).send({ linkedAccountId: card }).expect(400);
    await agent.patch(`/api/accounts/${bank}`).send({ linkedAccountId: card }).expect(400);
  });

  it("answers 404 for another user's bill", async () => {
    const alice = await signedUpAgent("alice@example.com");
    const bob = await signedUpAgent("bob@example.com");
    const { billId } = await setup(alice);
    await bob.post(`/api/bills/${billId}/pay`).send({}).expect(404);
    expect((await bob.get("/api/bills")).body.data).toEqual([]);
  });
});

describe("recurring", () => {
  it("creates a monthly salary and returns its next due date", async () => {
    const agent = await signedUpAgent();
    const bank = (await agent.post("/api/accounts").send({ kind: "BANK", name: "B" })).body.data
      .id as string;
    const res = await agent
      .post("/api/recurring")
      .send({
        name: "Salary",
        amount: 300000,
        direction: "IN",
        frequency: "MONTHLY",
        dayOfMonth: 25,
        accountId: bank,
      })
      .expect(201);
    expect(res.body.data).toMatchObject({
      name: "Salary",
      currency: "JPY",
      dayOfMonth: 25,
      active: true,
    });
    expect(res.body.data.nextDue).toMatch(/^\d{4}-\d{2}-25$/);
  });

  it("requires the day fields its frequency needs", async () => {
    const agent = await signedUpAgent();
    const bank = (await agent.post("/api/accounts").send({ kind: "BANK", name: "B" })).body.data
      .id as string;
    const base = { name: "X", amount: 100, direction: "OUT", accountId: bank };
    const weekly = await agent
      .post("/api/recurring")
      .send({ ...base, frequency: "WEEKLY" })
      .expect(400);
    expect(weekly.body.error.details[0].field).toBe("dayOfWeek");
    await agent
      .post("/api/recurring")
      .send({ ...base, frequency: "YEARLY", dayOfMonth: 1 })
      .expect(400);
    await agent
      .post("/api/recurring")
      .send({ ...base, frequency: "MONTHLY", dayOfMonth: 32 })
      .expect(400);
  });

  it("updates, pauses and deletes; other users get 404", async () => {
    const alice = await signedUpAgent("alice@example.com");
    const bob = await signedUpAgent("bob@example.com");
    const bank = (await alice.post("/api/accounts").send({ kind: "BANK", name: "B" })).body.data
      .id as string;
    const id = (
      await alice.post("/api/recurring").send({
        name: "Rent",
        amount: 90000,
        direction: "OUT",
        frequency: "MONTHLY",
        dayOfMonth: 1,
        accountId: bank,
      })
    ).body.data.id as string;
    const paused = await alice
      .patch(`/api/recurring/${id}`)
      .send({ active: false, amount: 95000 })
      .expect(200);
    expect(paused.body.data).toMatchObject({ active: false, amount: 95000 });
    await bob.patch(`/api/recurring/${id}`).send({ active: true }).expect(404);
    await bob.delete(`/api/recurring/${id}`).expect(404);
    await alice.delete(`/api/recurring/${id}`).expect(204);
    expect((await alice.get("/api/recurring")).body.data).toEqual([]);
  });

  it("refuses an account that isn't yours", async () => {
    const alice = await signedUpAgent("alice@example.com");
    const bob = await signedUpAgent("bob@example.com");
    const bank = (await alice.post("/api/accounts").send({ kind: "BANK", name: "B" })).body.data
      .id as string;
    await bob
      .post("/api/recurring")
      .send({
        name: "X",
        amount: 1,
        direction: "OUT",
        frequency: "MONTHLY",
        dayOfMonth: 1,
        accountId: bank,
      })
      .expect(404);
  });
});

describe("bills added by hand", () => {
  it("creates, rejects clashes and non-cards, edits the amount, and deletes", async () => {
    const agent = await signedUpAgent();
    const bank = (
      await agent.post("/api/accounts").send({ kind: "BANK", name: "Bank", initialBalance: 500000 })
    ).body.data.id as string;
    const card = (
      await agent
        .post("/api/accounts")
        .send({ kind: "CREDIT_CARD", name: "VISA", initialBalance: 0, linkedAccountId: bank })
    ).body.data.id as string;

    const made = (
      await agent
        .post("/api/bills")
        .send({ accountId: card, paymentDate: "2099-01-10", totalAmount: 45000 })
        .expect(201)
    ).body.data as { id: string; status: string; totalAmount: number };
    expect(made.status).toBe("UPCOMING");
    expect(made.totalAmount).toBe(45000);

    await agent
      .post("/api/bills")
      .send({ accountId: card, paymentDate: "2099-01-10", totalAmount: 1 })
      .expect(409);
    // A bill on a bank account needs a label, but no credit card is required.
    await agent
      .post("/api/bills")
      .send({ accountId: bank, paymentDate: "2099-02-10", totalAmount: 1 })
      .expect(400);
    const rent = (
      await agent
        .post("/api/bills")
        .send({
          accountId: bank,
          name: "Electricity",
          paymentDate: "2099-02-10",
          totalAmount: 7000,
        })
        .expect(201)
    ).body.data as { id: string; accountName: string; linkedAccountId: string };
    expect(rent.accountName).toBe("Electricity");
    expect(rent.linkedAccountId).toBe(bank);
    // Two differently named bills may share a day on the same account.
    await agent
      .post("/api/bills")
      .send({ accountId: bank, name: "Gas", paymentDate: "2099-02-10", totalAmount: 3000 })
      .expect(201);
    await agent
      .post("/api/bills")
      .send({ accountId: bank, name: "Gas", paymentDate: "2099-02-10", totalAmount: 3000 })
      .expect(409);
    // Paying it takes the money from that account.
    await agent.post(`/api/bills/${rent.id}/pay`).send({}).expect(200);
    const afterPay = (await agent.get("/api/accounts").expect(200)).body.data as {
      id: string;
      balance: number;
    }[];
    expect(afterPay.find((a) => a.id === bank)?.balance).toBe(500000 - 7000);
    await agent
      .post("/api/bills")
      .send({ accountId: card, paymentDate: "2099-02-10", totalAmount: 0 })
      .expect(400);

    const edited = (
      await agent.patch(`/api/bills/${made.id}`).send({ totalAmount: 52000 }).expect(200)
    ).body.data;
    expect(edited.totalAmount).toBe(52000);

    // An old bill can be recorded as already paid, leaving balances alone.
    const old = (
      await agent
        .post("/api/bills")
        .send({ accountId: card, paymentDate: "2026-03-10", totalAmount: 30000, alreadyPaid: true })
        .expect(201)
    ).body.data as { id: string; status: string };
    expect(old.status).toBe("PAID");
    const accounts = (await agent.get("/api/accounts").expect(200)).body.data as {
      id: string;
      balance: number;
    }[];
    expect(accounts.find((a) => a.id === bank)?.balance).toBe(500000 - 7000);

    const other = await signedUpAgent("other@example.com");
    await other.delete(`/api/bills/${made.id}`).expect(404);
    await agent.delete(`/api/bills/${made.id}`).expect(204);
    const left = (await agent.get("/api/bills").expect(200)).body.data as { id: string }[];
    expect(left.map((b) => b.id)).toContain(old.id);
    expect(left.map((b) => b.id)).not.toContain(made.id);
  });
});
