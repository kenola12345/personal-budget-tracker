import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import { resetLoginThrottle } from "../src/lib/login-throttle.js";
import { app, resetDb, signedUpAgent } from "./helpers.js";

beforeEach(async () => {
  resetLoginThrottle();
  await resetDb();
});

const valid = { email: "alice@example.com", password: "password123", name: "Alice" };

describe("POST /api/auth/signup", () => {
  it("creates the user, sets an httpOnly cookie and never returns the password hash", async () => {
    const res = await request(app).post("/api/auth/signup").send(valid).expect(201);
    expect(res.body.data).toMatchObject({
      email: "alice@example.com",
      role: "USER",
      language: "ja",
      mainCurrency: "JPY",
      monthStartDay: 1,
      theme: "auto",
    });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|password/i);
    const cookie = res.headers["set-cookie"]?.[0] ?? "";
    expect(cookie).toMatch(/token=/);
    expect(cookie).toMatch(/HttpOnly/i);
  });

  it("stores the chosen main currency without converting anything", async () => {
    const res = await request(app)
      .post("/api/auth/signup")
      .send({ ...valid, mainCurrency: "USD", language: "en" })
      .expect(201);
    expect(res.body.data).toMatchObject({ mainCurrency: "USD", language: "en" });
  });

  it("rejects a duplicate email with 409 EMAIL_TAKEN", async () => {
    await request(app).post("/api/auth/signup").send(valid).expect(201);
    const res = await request(app).post("/api/auth/signup").send(valid).expect(409);
    expect(res.body.error.code).toBe("EMAIL_TAKEN");
  });

  it("rejects invalid input with field details", async () => {
    const res = await request(app)
      .post("/api/auth/signup")
      .send({ email: "nope", password: "short", name: "" })
      .expect(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    const fields = res.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(["email", "password", "name"]));
  });
});

describe("POST /api/auth/login", () => {
  it("logs in with correct credentials", async () => {
    await request(app).post("/api/auth/signup").send(valid).expect(201);
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "Alice@Example.com", password: "password123" }) // email is case-insensitive
      .expect(200);
    expect(res.body.data.email).toBe("alice@example.com");
  });

  it("gives the same error for a wrong password and an unknown email", async () => {
    await request(app).post("/api/auth/signup").send(valid).expect(201);
    const wrong = await request(app)
      .post("/api/auth/login")
      .send({ email: valid.email, password: "wrong-password" })
      .expect(401);
    const unknown = await request(app)
      .post("/api/auth/login")
      .send({ email: "ghost@example.com", password: "password123" })
      .expect(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(wrong.body.error.code).toBe("INVALID_CREDENTIALS");
  });
});

describe("login lockout", () => {
  const attempt = (email: string, password: string) =>
    request(app).post("/api/auth/login").send({ email, password });

  it("locks the email after 5 wrong passwords, even for the right password", async () => {
    await request(app).post("/api/auth/signup").send(valid).expect(201);
    for (let i = 0; i < 5; i++) await attempt(valid.email, "wrong-password").expect(401);
    const locked = await attempt(valid.email, valid.password).expect(429);
    expect(locked.body.error.code).toBe("RATE_LIMITED");
  });

  it("locks unknown emails the same way so accounts can't be discovered", async () => {
    for (let i = 0; i < 5; i++) await attempt("ghost@example.com", "whatever123").expect(401);
    await attempt("ghost@example.com", "whatever123").expect(429);
  });

  it("a successful login resets the counter", async () => {
    await request(app).post("/api/auth/signup").send(valid).expect(201);
    for (let i = 0; i < 4; i++) await attempt(valid.email, "wrong-password").expect(401);
    await attempt(valid.email, valid.password).expect(200);
    for (let i = 0; i < 4; i++) await attempt(valid.email, "wrong-password").expect(401);
    await attempt(valid.email, valid.password).expect(200);
  });
});

describe("GET /api/auth/me and logout", () => {
  it("returns 401 UNAUTHENTICATED without a cookie", async () => {
    const res = await request(app).get("/api/auth/me").expect(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("returns the current user, then 401 after logout", async () => {
    const agent = await signedUpAgent();
    const me = await agent.get("/api/auth/me").expect(200);
    expect(me.body.data.email).toBe("alice@example.com");
    await agent.post("/api/auth/logout").expect(204);
    await agent.get("/api/auth/me").expect(401);
  });

  it("rejects a tampered token", async () => {
    await request(app).get("/api/auth/me").set("Cookie", "token=not.a.jwt").expect(401);
  });
});
