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
type Row = {
  index: number;
  merchant: string;
  amount: number;
  isDuplicate: boolean;
  suggestedCategoryId: string | null;
  suggestedTags: string[];
};

async function cardAccount(agent: Agent, currency = "JPY") {
  const res = await agent
    .post("/api/accounts")
    .send({ kind: "CREDIT_CARD", name: "横浜バンクカード VISA", currency });
  return res.body.data.id as string;
}

const includeAll = (rows: Row[]) => rows.map((r) => ({ index: r.index, include: true }));

describe("POST /api/imports/preview", () => {
  it("requires login", async () => {
    await request(app).post("/api/imports/preview").send({ accountId: "x", text: "y" }).expect(401);
  });

  it("parses the sample: 32 rows whose sum equals the statement total", async () => {
    const agent = await signedUpAgent();
    const accountId = await cardAccount(agent);
    const res = await agent
      .post("/api/imports/preview")
      .send({ accountId, text: sample })
      .expect(200);
    const p = res.body.data;
    expect(p.rows).toHaveLength(32);
    expect(p.rowsTotal).toBe(138377);
    expect(p.statementTotal).toBe(138377);
    expect(p.difference).toBe(0);
    expect(p.paymentDate).toBe("2026-12-10");
    expect(p.alreadyImported).toBe(false);
    // Preview must not save anything.
    expect(await prisma.transaction.count()).toBe(0);
    expect(await prisma.bill.count()).toBe(0);
  });

  it("suggests categories and a #travel tag for foreign rows", async () => {
    const agent = await signedUpAgent();
    const accountId = await cardAccount(agent);
    const categories = (await agent.get("/api/categories")).body.data as {
      id: string;
      name: string;
    }[];
    const id = (name: string) => categories.find((c) => c.name === name)?.id;
    const rows = (await agent.post("/api/imports/preview").send({ accountId, text: sample })).body
      .data.rows as Row[];
    const find = (m: string) => rows.find((r) => r.merchant === m);
    expect(find("ネットフリックス")?.suggestedCategoryId).toBe(id("Streaming"));
    expect(find("まいばすけっと 横浜店")?.suggestedCategoryId).toBe(id("Groceries"));
    expect(find("IN-N-OUT BURGER")?.suggestedCategoryId).toBe(id("Eating out"));
    expect(find("IN-N-OUT BURGER")?.suggestedTags).toEqual(["travel"]);
    expect(find("JR東日本")?.suggestedTags).toEqual([]);
  });

  it("lets the user's own rule win over the built-in one", async () => {
    const agent = await signedUpAgent();
    const accountId = await cardAccount(agent);
    const categories = (await agent.get("/api/categories")).body.data as {
      id: string;
      name: string;
    }[];
    const books = categories.find((c) => c.name === "Books")?.id;
    await agent
      .post("/api/category-rules")
      .send({ matchText: "vons", categoryId: books })
      .expect(201);
    const rows = (await agent.post("/api/imports/preview").send({ accountId, text: sample })).body
      .data.rows as Row[];
    expect(rows.find((r) => r.merchant.startsWith("VONS"))?.suggestedCategoryId).toBe(books);
  });

  it("answers 422 for an unknown format and rejects a non-yen account", async () => {
    const agent = await signedUpAgent();
    const accountId = await cardAccount(agent);
    const unknown = await agent
      .post("/api/imports/preview")
      .send({ accountId, text: "date,merchant\n2026-01-01,Shop" })
      .expect(422);
    expect(unknown.body.error.code).toBe("UNSUPPORTED_FORMAT");
    const usd = await cardAccount(agent, "USD");
    await agent.post("/api/imports/preview").send({ accountId: usd, text: sample }).expect(400);
  });

  it("answers 404 for someone else's account", async () => {
    const alice = await signedUpAgent("alice@example.com");
    const bob = await signedUpAgent("bob@example.com");
    const accountId = await cardAccount(alice);
    await bob.post("/api/imports/preview").send({ accountId, text: sample }).expect(404);
  });
});

describe("POST /api/imports", () => {
  it("saves the rows, creates one bill for 2026-12-10 and links the transactions", async () => {
    const agent = await signedUpAgent();
    const accountId = await cardAccount(agent);
    const rows = (await agent.post("/api/imports/preview").send({ accountId, text: sample })).body
      .data.rows as Row[];
    const res = await agent
      .post("/api/imports")
      .send({ accountId, text: sample, rows: includeAll(rows) })
      .expect(201);
    expect(res.body.data.created).toBe(32);

    const bills = await prisma.bill.findMany();
    expect(bills).toHaveLength(1);
    expect(bills[0]).toMatchObject({ totalAmount: 138377, status: "UPCOMING" });
    expect(bills[0]?.paymentDate.toISOString().slice(0, 10)).toBe("2026-12-10");
    const txs = await prisma.transaction.findMany({ where: { billId: bills[0]?.id } });
    expect(txs).toHaveLength(32);
    expect(txs.reduce((sum, t) => sum + t.amount, 0)).toBe(138377);
  });

  it("pasting the same statement again creates zero duplicates", async () => {
    const agent = await signedUpAgent();
    const accountId = await cardAccount(agent);
    const rows = (await agent.post("/api/imports/preview").send({ accountId, text: sample })).body
      .data.rows as Row[];
    await agent
      .post("/api/imports")
      .send({ accountId, text: sample, rows: includeAll(rows) })
      .expect(201);

    const again = await agent
      .post("/api/imports/preview")
      .send({ accountId, text: sample })
      .expect(200);
    expect(again.body.data.alreadyImported).toBe(true);
    expect((again.body.data.rows as Row[]).every((r) => r.isDuplicate)).toBe(true);

    const res = await agent
      .post("/api/imports")
      .send({ accountId, text: sample, rows: includeAll(rows) })
      .expect(409);
    expect(res.body.error.code).toBe("DUPLICATE_IMPORT");
    expect(await prisma.transaction.count()).toBe(32);
    expect(await prisma.bill.count()).toBe(1);
  });

  it("keeps foreign details, applies edits, and skips unticked rows", async () => {
    const agent = await signedUpAgent();
    const accountId = await cardAccount(agent);
    const rows = (await agent.post("/api/imports/preview").send({ accountId, text: sample })).body
      .data.rows as Row[];
    const innout = rows.find((r) => r.merchant === "IN-N-OUT BURGER");
    const edits = rows.map((r) => ({
      index: r.index,
      include: r.index !== 0, // untick the first row
      ...(r.index === innout?.index && { merchant: "In-N-Out", tags: ["LA-trip-2026"] }),
    }));
    const res = await agent
      .post("/api/imports")
      .send({ accountId, text: sample, rows: edits })
      .expect(201);
    expect(res.body.data.created).toBe(31);

    const tx = await prisma.transaction.findFirst({ where: { merchant: "In-N-Out" } });
    expect(tx).toMatchObject({
      amount: 2499,
      originalAmount: 1524,
      originalCurrency: "USD",
      merchantRaw: "IN-N-OUT BURGER",
      tags: ["LA-trip-2026"],
      noteFlag: "◎",
    });
    expect(tx?.fxRate?.toNumber()).toBe(163.961);
    expect(tx?.fxDate?.toISOString().slice(0, 10)).toBe("2026-10-19");
  });

  it("never stores the cardholder name, the card number or the pasted text", async () => {
    const agent = await signedUpAgent();
    const accountId = await cardAccount(agent);
    const rows = (await agent.post("/api/imports/preview").send({ accountId, text: sample })).body
      .data.rows as Row[];
    await agent
      .post("/api/imports")
      .send({ accountId, text: sample, rows: includeAll(rows) })
      .expect(201);
    const dump = JSON.stringify({
      tx: await prisma.transaction.findMany(),
      batches: await prisma.importBatch.findMany(),
      bills: await prisma.bill.findMany(),
    });
    expect(dump).not.toContain("◯◯");
    expect(dump).not.toContain("4531");
    expect(dump).not.toContain("葉山支店");
    const batch = await prisma.importBatch.findFirstOrThrow();
    expect(batch.textHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("rejects an empty selection and a category of the wrong direction", async () => {
    const agent = await signedUpAgent();
    const accountId = await cardAccount(agent);
    const rows = (await agent.post("/api/imports/preview").send({ accountId, text: sample })).body
      .data.rows as Row[];
    await agent
      .post("/api/imports")
      .send({
        accountId,
        text: sample,
        rows: rows.map((r) => ({ index: r.index, include: false })),
      })
      .expect(400);
    const categories = (await agent.get("/api/categories")).body.data as {
      id: string;
      name: string;
    }[];
    const salary = categories.find((c) => c.name === "Salary")?.id;
    await agent
      .post("/api/imports")
      .send({ accountId, text: sample, rows: [{ index: 0, include: true, categoryId: salary }] })
      .expect(400);
    expect(await prisma.transaction.count()).toBe(0); // all-or-nothing
  });
});
