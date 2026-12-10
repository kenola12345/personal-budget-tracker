import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import { app, resetDb, signedUpAgent } from "./helpers.js";

beforeEach(resetDb);

describe("accounts", () => {
  it("requires login", async () => {
    await request(app).get("/api/accounts").expect(401);
    await request(app).get("/api/balances/summary").expect(401);
  });

  it("creates an account in the main currency by default, with an initial snapshot", async () => {
    const agent = await signedUpAgent();
    const res = await agent
      .post("/api/accounts")
      .send({ kind: "BANK", name: "横浜銀行 普通", initialBalance: 1_000_000 })
      .expect(201);
    expect(res.body.data).toMatchObject({ currency: "JPY", balance: 1_000_000, sortOrder: 0 });
  });

  it("rejects a non-integer amount and an unknown currency", async () => {
    const agent = await signedUpAgent();
    const res = await agent
      .post("/api/accounts")
      .send({ kind: "BANK", name: "X", currency: "ZZZ", initialBalance: 1.5 })
      .expect(400);
    const fields = res.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(["currency", "initialBalance"]));
  });

  it("records balance updates as new snapshots and keeps the history", async () => {
    const agent = await signedUpAgent();
    const { body } = await agent.post("/api/accounts").send({ kind: "EMONEY", name: "PayPay" });
    const id = body.data.id as string;
    await agent.post(`/api/accounts/${id}/balance`).send({ amount: 5000 }).expect(201);
    await agent.post(`/api/accounts/${id}/balance`).send({ amount: 7200 }).expect(201);
    const list = await agent.get("/api/accounts").expect(200);
    expect(list.body.data[0].balance).toBe(7200);
    const history = await agent.get(`/api/accounts/${id}/balance-history`).expect(200);
    expect(history.body.data.map((s: { amount: number }) => s.amount)).toEqual([7200, 5000]);
  });

  it("keeps totals per currency and never converts", async () => {
    const agent = await signedUpAgent();
    await agent
      .post("/api/accounts")
      .send({ kind: "BANK", name: "Bank", initialBalance: 1_000_000 });
    await agent
      .post("/api/accounts")
      .send({ kind: "CASH", name: "Wallet", initialBalance: 40_000 });
    await agent
      .post("/api/accounts")
      .send({ kind: "CREDIT_CARD", name: "Visa", initialBalance: -138_377 });
    await agent
      .post("/api/accounts")
      .send({ kind: "BANK", name: "US bank", currency: "USD", initialBalance: 245_000 });
    await agent
      .post("/api/accounts")
      .send({ kind: "BANK", name: "Hidden", initialBalance: 999, includeInTotal: false });
    const res = await agent.get("/api/balances/summary").expect(200);
    expect(res.body.data.totals).toEqual([
      { currency: "JPY", amount: 901_623 }, // main currency first; the card lowers it
      { currency: "USD", amount: 245_000 },
    ]);
  });

  it("reorders accounts and rejects someone else's ids", async () => {
    const agent = await signedUpAgent();
    const a = (await agent.post("/api/accounts").send({ kind: "BANK", name: "A" })).body.data
      .id as string;
    const b = (await agent.post("/api/accounts").send({ kind: "BANK", name: "B" })).body.data
      .id as string;
    await agent
      .put("/api/accounts/order")
      .send({ ids: [b, a] })
      .expect(204);
    const list = await agent.get("/api/accounts");
    expect(list.body.data.map((x: { name: string }) => x.name)).toEqual(["B", "A"]);
    await agent
      .put("/api/accounts/order")
      .send({ ids: [b, "nope"] })
      .expect(404);
  });

  it("answers 404 for another user's account", async () => {
    const alice = await signedUpAgent("alice@example.com");
    const bob = await signedUpAgent("bob@example.com");
    const id = (await alice.post("/api/accounts").send({ kind: "BANK", name: "A" })).body.data
      .id as string;
    await bob.patch(`/api/accounts/${id}`).send({ name: "hacked" }).expect(404);
    await bob.post(`/api/accounts/${id}/balance`).send({ amount: 1 }).expect(404);
    await bob.delete(`/api/accounts/${id}`).expect(404);
    expect((await bob.get("/api/accounts")).body.data).toEqual([]);
  });

  it("archives an account out of the totals and deletes groups without deleting accounts", async () => {
    const agent = await signedUpAgent();
    const group = (await agent.post("/api/account-groups").send({ name: "Daily use" })).body
      .data as { id: string };
    const acc = (
      await agent
        .post("/api/accounts")
        .send({ kind: "BANK", name: "A", groupId: group.id, initialBalance: 100 })
    ).body.data as { id: string };
    await agent.patch(`/api/accounts/${acc.id}`).send({ archived: true }).expect(200);
    expect((await agent.get("/api/balances/summary")).body.data.totals[0].amount).toBe(0);
    await agent.delete(`/api/account-groups/${group.id}`).expect(204);
    const list = (await agent.get("/api/accounts")).body.data;
    expect(list[0].groupId).toBeNull();
  });

  it("lists supported currencies with decimals", async () => {
    const agent = await signedUpAgent();
    const res = await agent.get("/api/currencies").expect(200);
    expect(res.body.data).toEqual(
      expect.arrayContaining([
        { code: "JPY", decimals: 0 },
        { code: "USD", decimals: 2 },
      ]),
    );
  });
});
