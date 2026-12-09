import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import AuthMiddlewares from "@/app/middlewares/user/index.js";
import User from "@/database/services/user/index.js";
import { closeDb, resetDb } from "@tests/lib/db.js";
import { createUser } from "@tests/lib/factories.js";
import { createProbe } from "@tests/lib/probe.js";

let probe: ReturnType<typeof createProbe>;

describe("CheckExistingUserEmail middleware", () => {
  beforeEach(async () => {
    await resetDb();
    probe = createProbe("post", AuthMiddlewares.CheckExistingUserEmail.handler);
  });
  afterAll(closeDb);

  it("lets the request through when the email is free", async () => {
    const res = await request(probe.app)
      .post("/probe")
      .send({ email: "free@example.com" });

    expect(res.status).toBe(200);
    expect(probe.reached).toHaveBeenCalledOnce();
  });

  it("returns 409 when the email is already registered", async () => {
    await createUser({ email: "taken@example.com" });

    const res = await request(probe.app)
      .post("/probe")
      .send({ email: "taken@example.com" });

    expect(res.status).toBe(409);
    expect(res.body.status).toBe(409);
    expect(probe.reached).not.toHaveBeenCalled();
  });

  it("only blocks the exact email, not similar ones", async () => {
    await createUser({ email: "john@example.com" });

    const res = await request(probe.app)
      .post("/probe")
      .send({ email: "john@example.co" });

    expect(res.status).toBe(200);
    expect(probe.reached).toHaveBeenCalledOnce();
  });

  it("blocks an email held by an inactive or suspended account too", async () => {
    await createUser({ email: "suspended@example.com", status: "SUSPENDED" });

    const res = await request(probe.app)
      .post("/probe")
      .send({ email: "suspended@example.com" });

    expect(res.status).toBe(409);
    expect(probe.reached).not.toHaveBeenCalled();
  });

  it("fails closed when the database lookup throws", async () => {
    vi.spyOn(User.FindByEmail, "call").mockRejectedValueOnce(
      new Error("db down"),
    );

    const res = await request(probe.app)
      .post("/probe")
      .send({ email: "free@example.com" });

    expect(res.status).toBe(500);
    expect(probe.reached).not.toHaveBeenCalled();
  });
});
