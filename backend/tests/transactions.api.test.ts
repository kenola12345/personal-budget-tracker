import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import { app, resetDb, signedUpAgent } from "./helpers.js";

beforeEach(resetDb);

type Agent = Awaited<ReturnType<typeof signedUpAgent>>;
type Cat = { id: string; name: string; direction: string; parentId: string | null };

async function setup(agent: Agent) {
  const account = (await agent.post("/api/accounts").send({ kind: "BANK", name: "Bank" })).body
    .data as { id: string };
  const categories = (await agent.get("/api/categories")).body.data as Cat[];
  const byName = (n: string) => categories.find((c) => c.name === n)?.id ?? "";
  return { accountId: account.id, byName };
}

describe("categories", () => {
  it("requires login", async () => {
    await request(app).get("/api/categories").expect(401);
    await request(app).get("/api/transactions").expect(401);
  });

  it("gives every user default categories with subcategories", async () => {
    const agent = await signedUpAgent();
    const list = (await agent.get("/api/categories").expect(200)).body.data as Cat[];
    const food = list.find((c) => c.name === "Food");
    expect(food?.direction).toBe("OUT");
    expect(list.find((c) => c.name === "Groceries")?.parentId).toBe(food?.id);
    expect(list.find((c) => c.name === "Salary")?.direction).toBe("IN");
    // Listing twice must not seed twice.
    expect(((await agent.get("/api/categories")).body.data as Cat[]).length).toBe(list.length);
  });

  it("makes a subcategory inherit direction, and refuses a third level", async () => {
    const agent = await signedUpAgent();
    const { byName } = await setup(agent);
    const sub = await agent
      .post("/api/categories")
      .send({ name: "Fruit", parentId: byName("Groceries"), direction: "IN" })
      .expect(400);
    expect(sub.body.error.details[0].field).toBe("parentId");
    const ok = await agent
      .post("/api/categories")
      .send({ name: "Snacks", parentId: byName("Food"), direction: "IN" })
      .expect(201);
    expect(ok.body.data.direction).toBe("OUT");
  });

  it("refuses to delete a category that has subcategories", async () => {
    const agent = await signedUpAgent();
    const { byName } = await setup(agent);
    const res = await agent.delete(`/api/categories/${byName("Food")}`).expect(409);
    expect(res.body.error.code).toBe("CATEGORY_IN_USE");
  });
});

describe("transactions", () => {
  it("creates a transaction with a category and tags, and filters by them", async () => {
    const agent = await signedUpAgent();
    const { accountId, byName } = await setup(agent);
    const res = await agent
      .post("/api/transactions")
      .send({
        accountId,
        date: "2026-10-18",
        merchant: "まいばすけっと",
        amount: 1280,
        direction: "OUT",
        categoryId: byName("Groceries"),
        tags: ["LA-trip-2026"],
      })
      .expect(201);
    expect(res.body.data).toMatchObject({ date: "2026-10-18", amount: 1280, currency: "JPY" });
    await agent
      .post("/api/transactions")
      .send({ accountId, date: "2026-11-02", merchant: "Salary", amount: 300000, direction: "IN" })
      .expect(201);

    const all = (await agent.get("/api/transactions")).body.data as { merchant: string }[];
    expect(all.map((t) => t.merchant)).toEqual(["Salary", "まいばすけっと"]); // newest first
    const tagged = await agent.get("/api/transactions?tag=LA-trip-2026");
    expect(tagged.body.data).toHaveLength(1);
    const october = await agent.get("/api/transactions?from=2026-10-01&to=2026-10-31");
    expect(october.body.data).toHaveLength(1);
    const byCategory = await agent.get(`/api/transactions?categoryId=${byName("Groceries")}`);
    expect(byCategory.body.data).toHaveLength(1);
  });

  it("rejects a category whose direction doesn't match", async () => {
    const agent = await signedUpAgent();
    const { accountId, byName } = await setup(agent);
    const res = await agent
      .post("/api/transactions")
      .send({
        accountId,
        date: "2026-10-18",
        merchant: "X",
        amount: 100,
        direction: "OUT",
        categoryId: byName("Salary"),
      })
      .expect(400);
    expect(res.body.error.details[0].field).toBe("categoryId");
  });

  it("rejects non-positive and fractional amounts", async () => {
    const agent = await signedUpAgent();
    const { accountId } = await setup(agent);
    const base = { accountId, date: "2026-10-18", merchant: "X", direction: "OUT" };
    await agent
      .post("/api/transactions")
      .send({ ...base, amount: 0 })
      .expect(400);
    await agent
      .post("/api/transactions")
      .send({ ...base, amount: 10.5 })
      .expect(400);
  });

  it("splits a transaction across categories only when the parts add up", async () => {
    const agent = await signedUpAgent();
    const { accountId, byName } = await setup(agent);
    const base = {
      accountId,
      date: "2026-10-18",
      merchant: "Supermarket",
      amount: 3000,
      direction: "OUT",
    };
    const bad = await agent
      .post("/api/transactions")
      .send({
        ...base,
        splits: [
          { categoryId: byName("Groceries"), amount: 1000 },
          { categoryId: byName("Books"), amount: 1000 },
        ],
      })
      .expect(400);
    expect(bad.body.error.details[0].field).toBe("splits");

    const ok = await agent
      .post("/api/transactions")
      .send({
        ...base,
        categoryId: byName("Groceries"),
        splits: [
          { categoryId: byName("Groceries"), amount: 2000 },
          { categoryId: byName("Books"), amount: 1000 },
        ],
      })
      .expect(201);
    expect(ok.body.data.categoryId).toBeNull(); // categorised by its parts
    expect(ok.body.data.splits).toHaveLength(2);
    // The category filter finds it through a split.
    const found = await agent.get(`/api/transactions?categoryId=${byName("Books")}`);
    expect(found.body.data).toHaveLength(1);
    // A split category can't be deleted out from under it.
    await agent.delete(`/api/categories/${byName("Books")}`).expect(409);
  });

  it("keeps foreign-currency details as information only", async () => {
    const agent = await signedUpAgent();
    const { accountId } = await setup(agent);
    const res = await agent
      .post("/api/transactions")
      .send({
        accountId,
        date: "2026-10-19",
        merchant: "IN-N-OUT",
        amount: 2499,
        direction: "OUT",
        originalAmount: 1524,
        originalCurrency: "USD",
        fxRate: 163.961,
        fxDate: "2026-10-19",
      })
      .expect(201);
    expect(res.body.data).toMatchObject({
      amount: 2499, // the yen the card charged is what counts
      originalAmount: 1524,
      originalCurrency: "USD",
      fxRate: 163.961,
    });
  });

  it("updates and deletes", async () => {
    const agent = await signedUpAgent();
    const { accountId } = await setup(agent);
    const id = (
      await agent
        .post("/api/transactions")
        .send({ accountId, date: "2026-10-18", merchant: "A", amount: 100, direction: "OUT" })
    ).body.data.id as string;
    const updated = await agent
      .patch(`/api/transactions/${id}`)
      .send({ merchant: "B", amount: 200 });
    expect(updated.body.data).toMatchObject({ merchant: "B", amount: 200 });
    await agent.delete(`/api/transactions/${id}`).expect(204);
    await agent.delete(`/api/transactions/${id}`).expect(404);
  });

  it("answers 404 for another user's data and account", async () => {
    const alice = await signedUpAgent("alice@example.com");
    const bob = await signedUpAgent("bob@example.com");
    const { accountId } = await setup(alice);
    const id = (
      await alice
        .post("/api/transactions")
        .send({ accountId, date: "2026-10-18", merchant: "A", amount: 100, direction: "OUT" })
    ).body.data.id as string;
    await bob.patch(`/api/transactions/${id}`).send({ merchant: "x" }).expect(404);
    await bob.delete(`/api/transactions/${id}`).expect(404);
    await bob
      .post("/api/transactions")
      .send({ accountId, date: "2026-10-18", merchant: "A", amount: 100, direction: "OUT" })
      .expect(404);
    expect((await bob.get("/api/transactions")).body.data).toEqual([]);
  });
});
