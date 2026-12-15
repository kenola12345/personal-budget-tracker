import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import { prisma } from "../src/lib/prisma.js";
import { app, resetDb, signedUpAgent } from "./helpers.js";

beforeEach(resetDb);

const items = [
  { id: "w1", type: "net-worth", size: "medium", settings: {} },
  { id: "w2", type: "account-balance", size: "small", settings: { accountId: "abc" } },
];

describe("layouts", () => {
  it("requires login", async () => {
    await request(app).get("/api/layouts/dashboard?breakpoint=mobile").expect(401);
  });

  it("returns null until saved, then the saved layout in order", async () => {
    const agent = await signedUpAgent();
    expect((await agent.get("/api/layouts/dashboard?breakpoint=mobile")).body.data).toEqual({
      items: null,
    });
    await agent.put("/api/layouts/dashboard?breakpoint=mobile").send({ items }).expect(200);
    const res = await agent.get("/api/layouts/dashboard?breakpoint=mobile").expect(200);
    expect(res.body.data.items).toEqual(items);
  });

  it("keeps mobile and desktop layouts separate", async () => {
    const agent = await signedUpAgent();
    await agent.put("/api/layouts/dashboard?breakpoint=mobile").send({ items }).expect(200);
    expect(
      (await agent.get("/api/layouts/dashboard?breakpoint=desktop")).body.data.items,
    ).toBeNull();
  });

  it("is saved per user, so another login on another device sees it", async () => {
    const agent = await signedUpAgent("alice@example.com");
    await agent.put("/api/layouts/dashboard?breakpoint=desktop").send({ items }).expect(200);
    const other = request.agent(app);
    await other
      .post("/api/auth/login")
      .send({ email: "alice@example.com", password: "password123" })
      .expect(200);
    expect((await other.get("/api/layouts/dashboard?breakpoint=desktop")).body.data.items).toEqual(
      items,
    );
    const bob = await signedUpAgent("bob@example.com");
    expect((await bob.get("/api/layouts/dashboard?breakpoint=desktop")).body.data.items).toBeNull();
  });

  it("overwrites on a second save and resets to default", async () => {
    const agent = await signedUpAgent();
    await agent.put("/api/layouts/dashboard?breakpoint=mobile").send({ items }).expect(200);
    await agent
      .put("/api/layouts/dashboard?breakpoint=mobile")
      .send({ items: [items[1]] })
      .expect(200);
    expect(await prisma.widgetLayout.count()).toBe(1);
    await agent.delete("/api/layouts/dashboard?breakpoint=mobile").expect(204);
    expect(
      (await agent.get("/api/layouts/dashboard?breakpoint=mobile")).body.data.items,
    ).toBeNull();
  });

  it("rejects unknown widgets, sizes, pages and duplicate ids", async () => {
    const agent = await signedUpAgent();
    const put = (body: unknown, page = "dashboard") =>
      agent.put(`/api/layouts/${page}?breakpoint=mobile`).send(body as object);
    await put({ items: [{ id: "a", type: "nope", size: "small" }] }).expect(400);
    await put({ items: [{ id: "a", type: "net-worth", size: "huge" }] }).expect(400);
    await put({ items: [items[0], items[0]] }).expect(400);
    await put({ items }, "elsewhere").expect(400);
    await agent.get("/api/layouts/dashboard?breakpoint=tablet").expect(400);
  });

  it("falls back to the default when stored JSON is invalid", async () => {
    const agent = await signedUpAgent();
    const me = (await agent.get("/api/auth/me")).body.data.id as string;
    await prisma.widgetLayout.create({
      data: { userId: me, page: "dashboard", breakpoint: "mobile", items: [{ nonsense: true }] },
    });
    expect(
      (await agent.get("/api/layouts/dashboard?breakpoint=mobile")).body.data.items,
    ).toBeNull();
  });
});

describe("reports", () => {
  const today = new Date().toISOString().slice(0, 10);

  async function seed(agent: Awaited<ReturnType<typeof signedUpAgent>>) {
    const jpy = (await agent.post("/api/accounts").send({ kind: "BANK", name: "JPY" })).body.data
      .id as string;
    const usd = (
      await agent.post("/api/accounts").send({ kind: "BANK", name: "USD", currency: "USD" })
    ).body.data.id as string;
    const cats = (await agent.get("/api/categories")).body.data as { id: string; name: string }[];
    const id = (n: string) => cats.find((c) => c.name === n)?.id as string;
    const tx = (accountId: string, amount: number, direction: string, extra = {}) =>
      agent
        .post("/api/transactions")
        .send({ accountId, date: today, merchant: "X", amount, direction, ...extra })
        .expect(201);
    return { jpy, usd, id, tx };
  }

  it("sums income and expenses and rolls subcategories up to their category", async () => {
    const agent = await signedUpAgent();
    const { jpy, id, tx } = await seed(agent);
    await tx(jpy, 300000, "IN");
    await tx(jpy, 1000, "OUT", { categoryId: id("Groceries") });
    await tx(jpy, 2000, "OUT", { categoryId: id("Eating out") });
    await tx(jpy, 500, "OUT");
    const r = (await agent.get("/api/reports/monthly").expect(200)).body.data;
    expect(r).toMatchObject({ currency: "JPY", income: 300000, expenses: 3500 });
    expect(r.byCategory).toEqual([
      { categoryId: id("Food"), amount: 3000 },
      { categoryId: null, amount: 500 },
    ]);
  });

  it("history: back-dated spending lands in its own month, per category", async () => {
    const agent = await signedUpAgent();
    const { jpy, id, tx } = await seed(agent);
    await tx(jpy, 1000, "OUT", { categoryId: id("Groceries") });
    const lastYear = `${String(new Date().getUTCFullYear() - 1)}-03-15`;
    await tx(jpy, 7000, "OUT", { categoryId: id("Groceries"), date: lastYear });
    await tx(jpy, 2500, "OUT", { categoryId: id("Books"), date: lastYear });

    const r = (await agent.get("/api/reports/history?months=24").expect(200)).body.data as {
      months: {
        month: string;
        expenses: number;
        byCategory: { categoryId: string | null; amount: number }[];
      }[];
    };
    expect(r.months).toHaveLength(24);
    const march = r.months.find((m) => m.month === lastYear.slice(0, 7));
    expect(march?.expenses).toBe(9500);
    expect(march?.byCategory).toContainEqual({ categoryId: id("Food"), amount: 7000 });
    expect(r.months.at(-1)?.expenses).toBe(1000);
  });

  it("history: net worth at month end comes from the balance snapshots, per currency", async () => {
    const agent = await signedUpAgent();
    const { jpy, usd } = await seed(agent);
    await agent.post(`/api/accounts/${jpy}/balance`).send({ amount: 50000 }).expect(201);
    await agent.post(`/api/accounts/${usd}/balance`).send({ amount: 900 }).expect(201);
    const jp = (await agent.get("/api/reports/history?months=3").expect(200)).body.data;
    expect(jp.months.at(-1).netWorth).toBe(50000);
    // No spending was recorded yet, so earlier months are unknown rather than guessed.
    expect(jp.months[0].netWorth).toBeNull();
    expect(jp.months.at(-1).netWorthSource).toBe("recorded");
    const us = (await agent.get("/api/reports/history?months=3&currency=USD").expect(200)).body
      .data;
    expect(us.months.at(-1).netWorth).toBe(900);
  });

  it("recurring periods: a job change keeps the old pay in the past and the new pay from then on", async () => {
    const agent = await signedUpAgent();
    const { jpy } = await seed(agent);
    const salary = (
      await agent
        .post("/api/recurring")
        .send({
          name: "Salary",
          amount: 300000,
          direction: "IN",
          frequency: "MONTHLY",
          dayOfMonth: 25,
          accountId: jpy,
        })
        .expect(201)
    ).body.data.id as string;
    const now = new Date();
    const ym = (back: number) => {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
      return d.toISOString().slice(0, 7);
    };
    // New job began 2 months ago: pay day 10, new amount.
    const changed: { id: string; startMonth: string; dayOfMonth: number } = (
      await agent
        .post(`/api/recurring/${salary}/change`)
        .send({ fromMonth: ym(2), amount: 350000, dayOfMonth: 10 })
        .expect(201)
    ).body.data;
    expect(changed.startMonth).toBe(ym(2));
    expect(changed.dayOfMonth).toBe(10);

    const r = (await agent.get("/api/reports/history?months=6").expect(200)).body.data as {
      months: {
        month: string;
        income: number;
        scheduledIncome: number;
        scheduled: { date: string }[];
      }[];
    };
    const at = (back: number) => r.months.find((m) => m.month === ym(back));
    expect(at(4)?.scheduledIncome).toBe(300000);
    expect(at(4)?.scheduled[0]?.date.endsWith("-25")).toBe(true);
    expect(at(3)?.scheduledIncome).toBe(300000);
    expect(at(2)?.scheduledIncome).toBe(350000);
    // "Came in" includes the recurring salary, not just recorded transactions.
    expect(at(2)?.income).toBe(350000);
    expect(at(2)?.scheduled[0]?.date.endsWith("-10")).toBe(true);

    // Overtime in one month changes only that month.
    await agent
      .put(`/api/recurring/${changed.id}/overrides/${ym(1)}`)
      .send({ amount: 410000 })
      .expect(200);
    const r2 = (await agent.get("/api/reports/history?months=6").expect(200)).body.data as {
      months: { month: string; scheduledIncome: number }[];
    };
    expect(r2.months.find((m) => m.month === ym(1))?.scheduledIncome).toBe(410000);
    expect(r2.months.find((m) => m.month === ym(2))?.scheduledIncome).toBe(350000);
    await agent.delete(`/api/recurring/${changed.id}/overrides/${ym(1)}`).expect(200);
  });

  it("recurring periods: validates the end before start and keeps other users out", async () => {
    const agent = await signedUpAgent();
    const { jpy } = await seed(agent);
    await agent
      .post("/api/recurring")
      .send({
        name: "Rent",
        amount: 90000,
        direction: "OUT",
        frequency: "MONTHLY",
        dayOfMonth: 1,
        accountId: jpy,
        startMonth: "2026-05",
        endMonth: "2026-01",
      })
      .expect(400);
    const id = (
      await agent
        .post("/api/recurring")
        .send({
          name: "Rent",
          amount: 90000,
          direction: "OUT",
          frequency: "MONTHLY",
          dayOfMonth: 1,
          accountId: jpy,
          endMonth: "2020-01",
        })
        .expect(201)
    ).body.data as { id: string; nextDue: string | null };
    expect(id.nextDue).toBeNull();
    const other = await signedUpAgent("other@example.com");
    await other.post(`/api/recurring/${id.id}/change`).send({ fromMonth: "2026-01" }).expect(404);
    await other.put(`/api/recurring/${id.id}/overrides/2026-01`).send({ amount: 1 }).expect(404);
  });

  it("history: earlier net worth is worked out from income and spending, and a typed value wins", async () => {
    const agent = await signedUpAgent();
    const { jpy, tx } = await seed(agent);
    await agent.post(`/api/accounts/${jpy}/balance`).send({ amount: 1_000_000 }).expect(201);
    const now = new Date();
    const ym = (back: number) =>
      new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1))
        .toISOString()
        .slice(0, 7);
    // Last month: 300,000 in, 120,000 out => 180,000 saved.
    await tx(jpy, 300_000, "IN", { date: `${ym(1)}-10` });
    await tx(jpy, 120_000, "OUT", { date: `${ym(1)}-12` });
    // The month before: spent 50,000 and nothing came in => -50,000 "saved".
    await tx(jpy, 50_000, "OUT", { date: `${ym(2)}-05` });

    type M = {
      month: string;
      netWorth: number | null;
      netWorthSource: string | null;
      saved: number;
      netWorthEdited: boolean;
    };
    const get = async () =>
      (await agent.get("/api/reports/history?months=4").expect(200)).body.data.months as M[];
    let months = await get();
    const at = (back: number) => months.find((m) => m.month === ym(back));
    expect(at(0)?.netWorth).toBe(1_000_000);
    expect(at(1)?.saved).toBe(180_000);
    // End of last month = this month's end minus this month's savings (0 here).
    expect(at(1)?.netWorth).toBe(1_000_000);
    // End of two months ago = end of last month minus last month's savings.
    expect(at(2)?.netWorth).toBe(820_000);
    expect(at(2)?.saved).toBe(-50_000);
    expect(at(3)?.netWorth).toBe(870_000);
    expect(at(2)?.netWorthSource).toBe("estimated");

    // Typing a value for a month replaces its estimate and re-anchors the earlier months.
    await agent
      .put(`/api/reports/net-worth/${ym(2)}`)
      .send({ currency: "JPY", amount: 700_000 })
      .expect(200);
    months = await get();
    expect(at(2)?.netWorth).toBe(700_000);
    expect(at(2)?.netWorthSource).toBe("recorded");
    expect(at(2)?.netWorthEdited).toBe(true);
    expect(at(3)?.netWorth).toBe(750_000);
    expect(at(1)?.netWorth).toBe(1_000_000);

    await agent.delete(`/api/reports/net-worth/${ym(2)}?currency=JPY`).expect(200);
    months = await get();
    expect(at(2)?.netWorth).toBe(820_000);
    await agent
      .put("/api/reports/net-worth/2026-13")
      .send({ currency: "JPY", amount: 1 })
      .expect(400);
  });

  it("forecast: this month's income minus fixed costs, card bills and the savings goal", async () => {
    await request(app).get("/api/reports/forecast").expect(401);
    const agent = await signedUpAgent();
    const { jpy, tx } = await seed(agent);
    // A big balance must not matter: the plan comes from the month's income.
    await agent.post(`/api/accounts/${jpy}/balance`).send({ amount: 5_000_000 }).expect(201);
    await agent
      .post("/api/recurring")
      .send({
        name: "Salary",
        amount: 300_000,
        direction: "IN",
        frequency: "MONTHLY",
        dayOfMonth: 1,
        accountId: jpy,
      })
      .expect(201);
    await agent
      .post("/api/recurring")
      .send({
        name: "Rent",
        amount: 100_000,
        direction: "OUT",
        frequency: "MONTHLY",
        dayOfMonth: 1,
        accountId: jpy,
      })
      .expect(201);
    await tx(jpy, 20_000, "OUT");

    type F = {
      incomeTotal: number;
      fixedTotal: number;
      budget: number;
      spentSoFar: number;
      remaining: number;
      projectedSavings: number;
      savingsGoal: number;
    };
    const f = (await agent.get("/api/reports/forecast?goal=50000").expect(200)).body.data as F;
    expect(f.incomeTotal).toBe(300_000);
    expect(f.fixedTotal).toBe(100_000);
    expect(f.savingsGoal).toBe(50_000);
    expect(f.budget).toBe(150_000);
    expect(f.spentSoFar).toBe(20_000);
    expect(f.remaining).toBe(130_000);
    expect(f.projectedSavings).toBe(50_000);

    // Overspending eats into the savings goal.
    await tx(jpy, 200_000, "OUT");
    const over = (await agent.get("/api/reports/forecast?goal=50000").expect(200)).body.data as F;
    expect(over.remaining).toBe(-70_000);
    expect(over.projectedSavings).toBe(-20_000);
    await agent.get("/api/reports/forecast?currency=XXX").expect(400);
    await agent.get("/api/reports/forecast?goal=-5").expect(400);
  });

  it("history: validates the query and requires login", async () => {
    await request(app).get("/api/reports/history").expect(401);
    const agent = await signedUpAgent();
    await agent.get("/api/reports/history?months=99").expect(400);
  });

  it("counts a split transaction by its parts", async () => {
    const agent = await signedUpAgent();
    const { jpy, id, tx } = await seed(agent);
    await tx(jpy, 3000, "OUT", {
      splits: [
        { categoryId: id("Groceries"), amount: 2000 },
        { categoryId: id("Books"), amount: 1000 },
      ],
    });
    const r = (await agent.get("/api/reports/monthly")).body.data;
    expect(r.byCategory).toEqual([
      { categoryId: id("Food"), amount: 2000 },
      { categoryId: id("Shopping"), amount: 1000 },
    ]);
  });

  it("never mixes currencies", async () => {
    const agent = await signedUpAgent();
    const { jpy, usd, tx } = await seed(agent);
    await tx(jpy, 1000, "OUT");
    await tx(usd, 2500, "OUT");
    expect((await agent.get("/api/reports/monthly")).body.data.expenses).toBe(1000);
    expect((await agent.get("/api/reports/monthly?currency=USD")).body.data.expenses).toBe(2500);
  });

  it("returns a trend of the last N months, oldest first, with this month filled in", async () => {
    const agent = await signedUpAgent();
    const { jpy, tx } = await seed(agent);
    await tx(jpy, 4000, "OUT");
    await tx(jpy, 9000, "IN");
    const t = (await agent.get("/api/reports/trend?months=6").expect(200)).body.data;
    expect(t.points).toHaveLength(6);
    expect(t.points[5]).toMatchObject({ income: 9000, expenses: 4000 });
    expect(t.points[0]).toMatchObject({ income: 0, expenses: 0 });
    expect(t.points[0].month < t.points[5].month).toBe(true);
  });

  it("only sees the caller's transactions", async () => {
    const alice = await signedUpAgent("alice@example.com");
    const bob = await signedUpAgent("bob@example.com");
    const { jpy, tx } = await seed(alice);
    await tx(jpy, 1000, "OUT");
    expect((await bob.get("/api/reports/monthly")).body.data.expenses).toBe(0);
  });

  it("validates its query", async () => {
    const agent = await signedUpAgent();
    await agent.get("/api/reports/monthly?month=2026-13").expect(400);
    await agent.get("/api/reports/trend?months=99").expect(400);
  });
});
