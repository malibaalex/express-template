import type { Response } from "supertest";

/**
 * Normalize `Set-Cookie` from a supertest response into a string array.
 * Node's HTTP typing declares it as `string | string[] | undefined`,
 * and supertest sometimes widens it to `string`. Runtime behavior:
 * - one cookie  → string
 * - many cookies → string[]
 */
export function setCookies(res: Response): string[] {
  const raw = res.headers["set-cookie"];
  if (!raw) return [];
  return Array.isArray(raw) ? raw : [raw];
}
