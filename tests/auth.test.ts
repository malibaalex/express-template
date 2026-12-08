import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { api, newUser, ROUTES } from "./lib/app.js";
import {
  cleanupTestUsers,
  createUser,
  issueRefreshToken,
  loginAs,
  storedRefreshHashes,
  Token,
} from "./lib/db.js";
import { setCookies } from "./lib/headers.js";
import { UserStatus } from "../src/generated/prisma/client.js";

describe("auth", () => {
  beforeAll(cleanupTestUsers);
  afterAll(cleanupTestUsers);

  // -------------------------------------------------------------------------
  // Signup
  // -------------------------------------------------------------------------

  it("POST /signup creates a user and sets auth cookies", async () => {
    const u = newUser();
    const res = await api().post(ROUTES.signUp).send(u);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      email: u.email,
      fullName: u.fullName,
    });
    expect(res.body.data).not.toHaveProperty("password");

    const cookies = setCookies(res);
    expect(cookies.some((c) => c.startsWith("access_token="))).toBe(true);
    expect(cookies.some((c) => c.startsWith("refresh_token="))).toBe(true);
  });

  it("POST /signup rejects a duplicate email", async () => {
    const u = newUser();
    await api().post(ROUTES.signUp).send(u).expect(201);

    const dup = await api().post(ROUTES.signUp).send(u);
    expect(dup.status).toBe(409);
  });

  // -------------------------------------------------------------------------
  // Signin
  // -------------------------------------------------------------------------

  it("POST /signin rejects a wrong password", async () => {
    const u = await createUser(); // password = "secret123"
    const res = await api()
      .post(ROUTES.signIn)
      .send({ email: u.email, password: "wrongpassword" }); // 13 chars, still wrong

    expect(res.status).toBe(401);
  });

  it("POST /signin rejects an unknown email", async () => {
    const res = await api()
      .post(ROUTES.signIn)
      .send({ email: "nobody@test.com", password: "secret123" });

    expect(res.status).toBe(401);
  });

  it("POST /signin rejects a suspended user", async () => {
    const u = await createUser({ status: UserStatus.SUSPENDED });
    const res = await api()
      .post(ROUTES.signIn)
      .send({ email: u.email, password: "secret123" });

    expect(res.status).toBe(403);
  });

  it("POST /signin sets auth cookies on success", async () => {
    const u = await createUser();
    const res = await api()
      .post(ROUTES.signIn)
      .send({ email: u.email, password: "secret123" });

    expect(res.status).toBe(200);
    const cookies = setCookies(res);
    expect(cookies.some((c) => c.startsWith("access_token="))).toBe(true);
    expect(cookies.some((c) => c.startsWith("refresh_token="))).toBe(true);
  });

  // -------------------------------------------------------------------------
  // /me
  // -------------------------------------------------------------------------

  it("GET /me returns the authenticated user via cookie", async () => {
    const u = await createUser();
    const { headers } = await loginAs(u);

    const res = await api().get(ROUTES.me).set(headers).expect(200);
    expect(res.body.data).toMatchObject({
      email: u.email,
      fullName: u.fullName,
    });
    expect(res.body.data).not.toHaveProperty("password");
  });

  it("GET /me returns 401 without credentials", async () => {
    await api().get(ROUTES.me).expect(401);
  });

  it("GET /me returns 401 with a forged access token", async () => {
    const u = await createUser();
    // Signed with the *refresh* secret — must fail access verification.
    const forged = Token.signRefresh({ sub: u.id });

    await api()
      .get(ROUTES.me)
      .set("Cookie", `access_token=${forged}`)
      .expect(401);
  });

  // -------------------------------------------------------------------------
  // Refresh + rotation
  // -------------------------------------------------------------------------

  it("POST /refresh rejects without a refresh cookie", async () => {
    await api().post(ROUTES.refresh).expect(401);
  });

  it("POST /refresh rotates the stored token", async () => {
    const u = await createUser();
    const old = await issueRefreshToken(u);

    const res = await api().post(ROUTES.refresh).set(old.cookie).expect(200);

    const newCookies = setCookies(res);
    expect(newCookies.some((c) => c.startsWith("refresh_token="))).toBe(true);

    const hashes = await storedRefreshHashes(u.id);
    expect(hashes).not.toContain(old.hash);
    expect(hashes).toHaveLength(1);
  });

  it("POST /refresh rejects an expired refresh token", async () => {
    const u = await createUser();
    const expired = await issueRefreshToken(u, -1_000); // already expired

    const res = await api().post(ROUTES.refresh).set(expired.cookie);
    expect(res.status).toBe(401);
  });

  it("POST /refresh rejects a refresh token for a suspended user", async () => {
    const u = await createUser({ status: UserStatus.ACTIVE });
    const refresh = await issueRefreshToken(u);

    // Flip status after issuing the token
    const { prisma } = await import("../src/database/system/db.js");
    await prisma.user.update({
      where: { id: u.id },
      data: { status: UserStatus.SUSPENDED },
    });

    const res = await api().post(ROUTES.refresh).set(refresh.cookie);
    expect(res.status).toBe(401);
  });

  it("a stale refresh token cannot be reused after rotation", async () => {
    const u = await createUser();
    const old = await issueRefreshToken(u);

    // First rotation succeeds
    await api().post(ROUTES.refresh).set(old.cookie).expect(200);

    // Second use of the *old* token must fail
    const replay = await api().post(ROUTES.refresh).set(old.cookie);
    expect(replay.status).toBe(401);
  });

  // -------------------------------------------------------------------------
  // Signout
  // -------------------------------------------------------------------------

  it("POST /signout clears cookies and revokes the refresh token", async () => {
    const u = await createUser();
    const { headers } = await loginAs(u);

    const res = await api().post(ROUTES.signOut).set(headers).expect(200);

    const cleared = setCookies(res);
    // Both cookies should be set to empty + Expires=Thu, 01 Jan 1970
    expect(cleared.some((c) => /^access_token=;/.test(c))).toBe(true);
    expect(cleared.some((c) => /^refresh_token=;/.test(c))).toBe(true);

    const hashes = await storedRefreshHashes(u.id);
    expect(hashes).toHaveLength(0);
  });

  it("POST /signout succeeds even without a refresh cookie", async () => {
    await api().post(ROUTES.signOut).expect(200);
  });
});
