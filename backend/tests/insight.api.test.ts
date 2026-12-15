import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import { app, resetDb, signedUpAgent } from "./helpers.js";

beforeEach(resetDb);

type Agent = Awaited<ReturnType<typeof signedUpAgent>>;

const monthsAgo = (back: number, day = 10): string => {
  const d = new Date();
  const first = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1));
  return `${first.toISOString().slice(0, 8)}${String(day).padStart(2, "0")}`;
};

async function seed(agent: Agent) {
  const bank = (await agent.post("/api/accounts").send({ kind: "BANK", name: "Bank" })).body.data
    .id as string;
  const cats = (await agent.get("/api/categories")).body.data as { id: string; name: string }[];
  const id = (n: string) => cats.find((c) => c.name === n)?.id as string;
  const tx = (amount: number, merchant: string, date: string, extra = {}) =>
    agent
      .post("/api/transactions")
      .send({ accountId: bank, date, merchant, amount, direction: "OUT", ...extra })
      .expect(201);
  return { bank, id, tx };
}

describe("subscriptions", () => {
  it("requires login", async () => {
    await request(app).get("/api/subscriptions").expect(401);
  });

  it("suggests, confirms, totals, flags a price change and remembers a dismissal", async () => {
    const agent = await signedUpAgent();
    const { tx } = await seed(agent);
    await tx(1590, "ネットフリックス", monthsAgo(1, 22));
    await tx(980, "SPOTIFY", monthsAgo(2, 10));
    await tx(1080, "SPOTIFY", monthsAgo(1, 10));
    await tx(600, "カフェ", monthsAgo(1, 3)); // a one-off is not a subscription

    type Overview = {
      items: { key: string; status: string; amount: number; previousAmount: number | null }[];
      confirmed: { monthly: number; yearly: number }[];
      suggested: { monthly: number }[];
    };
    let o = (await agent.get("/api/subscriptions").expect(200)).body.data as Overview;
    expect(o.items.map((s) => s.key).sort()).toEqual(["SPOTIFY", "ネットフリックス"]);
    expect(o.items.every((s) => s.status === "SUGGESTED")).toBe(true);
    expect(o.suggested[0]?.monthly).toBe(2670);
    expect(o.confirmed).toEqual([]);
    expect(o.items.find((s) => s.key === "SPOTIFY")?.previousAmount).toBe(980);

    o = (
      await agent
        .patch(`/api/subscriptions/${encodeURIComponent("ネットフリックス")}`)
        .send({ status: "CONFIRMED" })
        .expect(200)
    ).body.data as Overview;
    expect(o.confirmed[0]).toMatchObject({ monthly: 1590, yearly: 19080 });

    o = (await agent.patch("/api/subscriptions/SPOTIFY").send({ status: "DISMISSED" }).expect(200))
      .body.data as Overview;
    expect(o.items.map((s) => s.key)).toEqual(["ネットフリックス"]);

    const other = await signedUpAgent("other@example.com");
    expect(((await other.get("/api/subscriptions")).body.data as Overview).items).toEqual([]);
    await agent.patch("/api/subscriptions/SPOTIFY").send({ status: "NOPE" }).expect(400);
  });
});

describe("budgets", () => {
  type Progress = {
    budgets: {
      id: string;
      categoryName: string | null;
      spent: number;
      left: number;
      percent: number;
      state: string;
      carried: number;
    }[];
  };

  it("requires login", async () => {
    await request(app).get("/api/budgets/progress").expect(401);
  });

  it("tracks a category (with its subcategories) and the overall budget, with colour states", async () => {
    const agent = await signedUpAgent();
    const { id, tx } = await seed(agent);
    const today = new Date().toISOString().slice(0, 10);
    await tx(20_000, "Shop", today, { categoryId: id("Groceries") });
    await tx(10_000, "Cafe", today, { categoryId: id("Eating out") });
    await tx(5_000, "Misc", today);

    await agent
      .post("/api/budgets")
      .send({ categoryId: id("Food"), limit: 40_000 })
      .expect(201);
    const created = (await agent.post("/api/budgets").send({ limit: 100_000 }).expect(201)).body
      .data as Progress;
    // A second budget for the same category is refused.
    await agent
      .post("/api/budgets")
      .send({ categoryId: id("Food"), limit: 1 })
      .expect(409);
    await agent.post("/api/budgets").send({ limit: 1 }).expect(409);

    const food = created.budgets.find((b) => b.categoryName === "Food");
    const overall = created.budgets.find((b) => b.categoryName === null);
    // Groceries and Eating out are Food's subcategories.
    expect(food).toMatchObject({ spent: 30_000, left: 10_000, percent: 75, state: "warn" });
    expect(overall).toMatchObject({ spent: 35_000, percent: 35, state: "ok" });
    expect(created.budgets[0]?.categoryName).toBeNull();

    // Lowering the limit turns the bar red.
    const updated = (
      await agent
        .patch(`/api/budgets/${food?.id ?? ""}`)
        .send({ limit: 25_000 })
        .expect(200)
    ).body.data as Progress;
    expect(updated.budgets.find((b) => b.categoryName === "Food")?.state).toBe("over");

    // Budgets are for spending categories only and belong to their owner.
    await agent
      .post("/api/budgets")
      .send({
        categoryId: (
          (await agent.get("/api/categories")).body.data as { id: string; direction: string }[]
        ).find((c) => c.direction === "IN")?.id,
        limit: 5,
      })
      .expect(400);
    const other = await signedUpAgent("other@example.com");
    await other
      .patch(`/api/budgets/${food?.id ?? ""}`)
      .send({ limit: 1 })
      .expect(404);
    await other.delete(`/api/budgets/${food?.id ?? ""}`).expect(404);
    await agent.delete(`/api/budgets/${food?.id ?? ""}`).expect(204);
  });

  it("rollover adds last month's unspent money", async () => {
    const agent = await signedUpAgent();
    const { id, tx } = await seed(agent);
    await tx(4_000, "Last month", monthsAgo(1, 15), { categoryId: id("Transport") });
    await agent
      .post("/api/budgets")
      .send({ categoryId: id("Transport"), limit: 10_000, rollover: true })
      .expect(201);
    const p = (await agent.get("/api/budgets/progress").expect(200)).body.data as Progress;
    expect(p.budgets[0]).toMatchObject({ carried: 6_000, spent: 0, left: 16_000 });
  });
});
