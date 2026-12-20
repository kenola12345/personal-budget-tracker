import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import { app, resetDb, signedUpAgent } from "./helpers.js";

beforeEach(resetDb);

const paypay = [
  "2026/10/2\tセブンーイレブン\t本人*\tPayPayクレジット\t1回\t496\t0\t496\t496\t0\t0\t2026/11/27",
  "2026/10/2\tセブンーイレブン\t本人*\tPayPayクレジット\t1回\t496\t0\t496\t496\t0\t0\t2026/11/27",
  "2026/10/12\tＵｂｅｒ　Ｅａｔｓ\t本人*\tPayPayクレジット\t1回\t3932\t0\t3932\t3932\t0\t0\t2026/11/27",
  "2026/10/28\tＰａｙＰａｙ証券\t本人*\tPayPayクレジット\t1回\t9472\t0\t9472\t9472\t0\t0\t2026/11/27",
].join("\n");

const yokohama = [
  "ご利用日\tご利用店名\tご利用金額",
  "#\t26/10/18\tノボロック\t6,980\t１\t１\t6,980\t\t◎",
  "B#\t26/10/28\tＪＲ東日本モバイルＳｕｉｃａ●\t10,000\t１\t１\t10,000\t\t",
].join("\n");

describe("auth", () => {
  it("every finance route needs a login", async () => {
    for (const path of ["/api/overview", "/api/accounts", "/api/expenses", "/api/incomes"]) {
      await request(app).get(path).expect(401);
    }
  });
});

describe("balances", () => {
  it("keeps the balances you type, adds them up, and never moves them by itself", async () => {
    const agent = await signedUpAgent();
    const bank = (
      await agent
        .post("/api/accounts")
        .send({ name: "Yokohama", kind: "CHECKING", balance: 480000 })
        .expect(201)
    ).body.data as { id: string };
    await agent
      .post("/api/accounts")
      .send({ name: "Savings", kind: "SAVINGS", balance: 1500000 })
      .expect(201);

    // Spending and income do not touch a balance.
    await agent
      .post("/api/expenses")
      .send({ date: "2026-10-02", merchant: "Shop", amount: 1000 })
      .expect(201);
    await agent.post("/api/incomes").send({ date: "2026-10-25", amount: 300000 }).expect(201);
    let o = (await agent.get("/api/overview?month=2026-10").expect(200)).body.data;
    expect(o.totalBalance).toBe(1980000);

    await agent.patch(`/api/accounts/${bank.id}`).send({ balance: 470000 }).expect(200);
    o = (await agent.get("/api/overview?month=2026-10").expect(200)).body.data;
    expect(o.totalBalance).toBe(1970000);

    await agent.post("/api/accounts").send({ name: "", balance: 1 }).expect(400);
    await agent.delete(`/api/accounts/${bank.id}`).expect(204);
    expect((await agent.get("/api/accounts")).body.data).toHaveLength(1);
  });

  it("other users' accounts answer 404", async () => {
    const alice = await signedUpAgent();
    const id = (await alice.post("/api/accounts").send({ name: "A", balance: 1 })).body.data
      .id as string;
    const bob = await signedUpAgent("bob@example.com");
    await bob.patch(`/api/accounts/${id}`).send({ balance: 5 }).expect(404);
    await bob.delete(`/api/accounts/${id}`).expect(404);
    expect((await bob.get("/api/accounts")).body.data).toEqual([]);
  });
});

describe("pasted statements", () => {
  it("imports a PayPay list, guesses categories, and pasting it twice adds nothing", async () => {
    const agent = await signedUpAgent();
    const first = (await agent.post("/api/imports").send({ text: paypay }).expect(201)).body.data;
    // Two identical rows on the same day are two real purchases.
    expect(first).toMatchObject({
      source: "PAYPAY",
      found: 4,
      added: 4,
      skipped: 0,
      addedAmount: 14396,
    });

    const again = (await agent.post("/api/imports").send({ text: paypay }).expect(201)).body.data;
    expect(again).toMatchObject({ added: 0, skipped: 4, addedAmount: 0 });

    const list = (await agent.get("/api/expenses?month=2026-10").expect(200)).body.data as {
      merchant: string;
      category: string;
      source: string;
    }[];
    expect(list).toHaveLength(4);
    expect(list.find((e) => e.merchant === "Uber Eats")?.category).toBe("delivery");
    expect(list.find((e) => e.merchant === "PayPay証券")?.category).toBe("investing");
    expect(list.every((e) => e.source === "PAYPAY")).toBe(true);
  });

  it("imports a Yokohama statement and refuses text that is not a statement", async () => {
    const agent = await signedUpAgent();
    const r = (await agent.post("/api/imports").send({ text: yokohama }).expect(201)).body.data;
    expect(r).toMatchObject({ source: "YOKOHAMA", added: 2, addedAmount: 16980 });
    await agent.post("/api/imports").send({ text: "hello" }).expect(422);
    await agent.post("/api/imports").send({ text: "" }).expect(400);
  });

  it("another user can import the same statement", async () => {
    const alice = await signedUpAgent();
    await alice.post("/api/imports").send({ text: yokohama }).expect(201);
    const bob = await signedUpAgent("bob@example.com");
    expect(
      (await bob.post("/api/imports").send({ text: yokohama }).expect(201)).body.data.added,
    ).toBe(2);
  });
});

describe("spending and income by hand", () => {
  it("adds, edits and deletes your own spending", async () => {
    const agent = await signedUpAgent();
    const made = (
      await agent
        .post("/api/expenses")
        .send({
          date: "2026-10-05",
          merchant: "Cash at the market",
          amount: 1500,
          category: "groceries",
        })
        .expect(201)
    ).body.data as { id: string; source: string; category: string };
    expect(made).toMatchObject({ source: "OTHER", category: "groceries" });

    const edited = (
      await agent
        .patch(`/api/expenses/${made.id}`)
        .send({ amount: 1800, category: "fun" })
        .expect(200)
    ).body.data;
    expect(edited).toMatchObject({ amount: 1800, category: "fun" });

    await agent
      .post("/api/expenses")
      .send({ date: "2026-10-05", merchant: "x", amount: 0 })
      .expect(400);
    await agent.post("/api/expenses").send({ date: "10/05", merchant: "x", amount: 5 }).expect(400);
    await agent.delete(`/api/expenses/${made.id}`).expect(204);
    await agent.delete(`/api/expenses/${made.id}`).expect(404);
  });

  it("lists income per month and edits it", async () => {
    const agent = await signedUpAgent();
    const salary = (
      await agent.post("/api/incomes").send({ date: "2026-10-10", amount: 280000 }).expect(201)
    ).body.data as { id: string; label: string };
    expect(salary.label).toBe("Salary");
    await agent.post("/api/incomes").send({ date: "2026-09-10", amount: 250000 }).expect(201);
    expect((await agent.get("/api/incomes?month=2026-10")).body.data).toHaveLength(1);
    await agent
      .patch(`/api/incomes/${salary.id}`)
      .send({ amount: 290000, label: "Salary + overtime" })
      .expect(200);
    expect((await agent.get("/api/incomes?month=2026-10")).body.data[0]).toMatchObject({
      amount: 290000,
      label: "Salary + overtime",
    });
    await agent.delete(`/api/incomes/${salary.id}`).expect(204);
  });
});

describe("overview", () => {
  it("totals the month, fills the calendar, and shows habits and the biggest spending", async () => {
    const agent = await signedUpAgent();
    await agent.post("/api/imports").send({ text: paypay }).expect(201);
    await agent.post("/api/incomes").send({ date: "2026-10-25", amount: 300000 }).expect(201);
    await agent.post("/api/incomes").send({ date: "2026-09-25", amount: 250000 }).expect(201);
    await agent
      .post("/api/expenses")
      .send({ date: "2026-09-03", merchant: "Old", amount: 2000 })
      .expect(201);

    const o = (await agent.get("/api/overview?month=2026-10").expect(200)).body.data;
    expect(o).toMatchObject({
      month: "2026-10",
      from: "2026-10-01",
      to: "2026-10-31",
      income: 300000,
      spent: 14396,
    });
    expect(o.saved).toBe(300000 - 14396);

    const day = o.days.find((d: { date: string }) => d.date === "2026-10-02");
    expect(day).toMatchObject({ spent: 992, count: 2, categories: ["convenience"] });
    expect(o.days.find((d: { date: string }) => d.date === "2026-10-25")).toMatchObject({
      income: 300000,
    });

    expect(o.byCategory[0]).toMatchObject({ category: "investing", amount: 9472 });
    expect(o.habits.map((h: { category: string }) => h.category)).toContain("delivery");
    expect(o.habits[0]).toMatchObject({ category: "delivery", amount: 3932, count: 1 });
    expect(o.biggestDay).toEqual({ date: "2026-10-28", amount: 9472 });
    expect(o.littleBuys).toEqual({ count: 2, amount: 992 });
    expect(o.topMerchants[0]).toMatchObject({ merchant: "PayPay証券" });
    expect(o.weekdays).toHaveLength(7);

    const last = o.months[o.months.length - 1];
    const sep = o.months.find((m: { month: string }) => m.month === "2026-09");
    expect(last).toMatchObject({ month: "2026-10", income: 300000, spent: 14396 });
    expect(sep).toMatchObject({ income: 250000, spent: 2000 });
    expect(o.months).toHaveLength(6);
  });

  it("is empty but valid for a new user and rejects a bad month", async () => {
    const agent = await signedUpAgent();
    const o = (await agent.get("/api/overview").expect(200)).body.data;
    expect(o).toMatchObject({ totalBalance: 0, income: 0, spent: 0, days: [], biggestDay: null });
    await agent.get("/api/overview?month=2026-13").expect(400);
  });
});
