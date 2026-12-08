import { prisma } from "@/database/system/db.js";
import { Token, Password } from "@/app/controllers/user/lib/index.js";
import RefreshToken from "@/database/services/refresh-token/index.js";
import { UserStatus } from "@/generated/prisma/enums.js";

const PREFIX = "authtest+";

/** Must match `TokenUtils.extractAccess`. */
const ACCESS_COOKIE = "access_token";

/** Must match `TokenUtils.extractRefresh`. */
const REFRESH_COOKIE = "refresh_token";

export { Token };

/**
 * Sign an access token matching the exact shape `SignInUserController` produces.
 * Note the nested `payload` — the JWT carries `{ payload: { sub, ... } }`,
 * which is why `GetUserMeController` reads `payload.payload.sub`.
 */
export function accessTokenFor(user: {
  id: string;
  email: string;
  fullName: string;
  status: UserStatus;
}): string {
  return Token.signAccess({
    payload: {
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      status: user.status,
    },
  });
}

// ---------------------------------------------------------------------------
// User fixtures
// ---------------------------------------------------------------------------

type UserOverrides = {
  status?: UserStatus;
  /** Plaintext — hashed via the same util the controllers use. */
  password?: string;
  fullName?: string;
  email?: string;
};

export async function createUser(overrides: UserOverrides = {}) {
  const plaintext = overrides.password ?? "secret123";

  return prisma.user.create({
    data: {
      email: overrides.email ?? `${PREFIX}${crypto.randomUUID()}@test.com`,
      fullName: overrides.fullName ?? "Test User",
      password: await Password.hash(plaintext),
      status: overrides.status ?? UserStatus.ACTIVE,
    },
  });
}

export type TokenUser = Awaited<ReturnType<typeof createUser>>;

// ---------------------------------------------------------------------------
// Cookie helpers
// ---------------------------------------------------------------------------

/** Use as: api().get(url).set(authCookie(user)) */
export const authCookie = (user: TokenUser) => ({
  Cookie: `${ACCESS_COOKIE}=${accessTokenFor(user)}`,
});

/**
 * Sign a refresh token, persist its hash via the real `RefreshToken.Save`
 * service (same call the controllers make), and return everything a test
 * needs to assert against it.
 */
export async function issueRefreshToken(
  user: TokenUser,
  ttlMs = Number(process.env.JWT_REFRESH_SECRET_KEY_EXPIRES_IN) * 1000,
) {
  const raw = Token.signRefresh({ sub: user.id });
  const hash = Token.hashRefresh(raw);

  await RefreshToken.Save.call({
    token: hash,
    userId: user.id,
    expiresAt: new Date(Date.now() + ttlMs),
  });

  return {
    raw, // send back as a cookie
    hash, // assert against DB rows
    cookie: { Cookie: `${REFRESH_COOKIE}=${raw}` },
  };
}

/** Both cookies in one header — handy for `api().get(url).set(loginAs(u).headers)`. */
export async function loginAs(user: TokenUser) {
  const refresh = await issueRefreshToken(user);
  return {
    headers: {
      Cookie: `${ACCESS_COOKIE}=${accessTokenFor(user)}; ${REFRESH_COOKIE}=${refresh.raw}`,
    },
  };
}

// ---------------------------------------------------------------------------
// Inspection helpers
// ---------------------------------------------------------------------------

/** Return every refresh-token hash stored for a user (revoked or not). */
export async function storedRefreshHashes(userId: string): Promise<string[]> {
  const rows = await RefreshToken.FindByUserId.call({ userId });
  return (rows ?? []).map((r) => r.token);
}

/** Wipe refresh tokens for one user — keeps the user row intact. */
export async function wipeRefreshTokens(userId: string) {
  await prisma.refreshToken.deleteMany({ where: { userId } });
}

// ---------------------------------------------------------------------------
// Cleanup
// ---------------------------------------------------------------------------

/**
 * Delete every test-created user. Cascade on `RefreshToken.user` wipes their
 * refresh tokens automatically, so no second `deleteMany` is needed.
 */
export async function cleanupTestUsers() {
  await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
}
