import request from "supertest";
import { describe, expect, it } from "vitest";

import { HTTP_MSG } from "@/core/utils/utils-constant.js";
import { app } from "./lib/app.js";

describe("App", () => {
  it("GET / returns the welcome message", async () => {
    const res = await request(app).get("/");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 200, message: HTTP_MSG.WELCOME });
    expect(res.body.data).toHaveProperty("port");
  });

  it("wraps every response in the standard envelope", async () => {
    const res = await request(app).get("/");

    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(Object.keys(res.body)).toEqual(
      expect.arrayContaining(["status", "message", "timestamp", "data"]),
    );
    expect(new Date(res.body.timestamp).toISOString()).toBe(res.body.timestamp);
  });

  it("POST / returns 405", async () => {
    const res = await request(app).post("/");

    expect(res.status).toBe(405);
    expect(res.body).toMatchObject({
      status: 405,
      message: HTTP_MSG.METHOD_NOT_ALLOWED,
    });
  });

  it.each(["/does-not-exist", "/api/does-not-exist", "/api/auth/nope"])(
    "returns 404 for unknown route %s",
    async (path) => {
      const res = await request(app).get(path);

      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        status: 404,
        message: HTTP_MSG.NOT_FOUND,
      });
    },
  );

  it("returns 404 for a known path with an unregistered method", async () => {
    const res = await request(app).get("/api/auth/sign-up");

    expect(res.status).toBe(404);
  });
});
