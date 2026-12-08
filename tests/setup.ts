// tests/setup.ts

// ---------------------------------------------------------------------------
// 1. Force a clean slate.
//    Anything already in process.env (from .env via dotenv, direnv, IDE,
//    `dotenv-cli`, `env $(cat .env)`, etc.) is removed so the values below
//    are the only thing the Zod schema in utils-env.ts ever sees.
// ---------------------------------------------------------------------------
const SCHEMA_KEYS = [
  "APP_URL",
  "NODE_ENV",
  "PORT",
  "DATABASE_URL",
  "JWT_ACCESS_SECRET_KEY",
  "JWT_ACCESS_SECRET_KEY_EXPIRES_IN",
  "JWT_REFRESH_SECRET_KEY",
  "JWT_REFRESH_SECRET_KEY_EXPIRES_IN",
  "COOKIE_SECRET",
] as const;

for (const key of SCHEMA_KEYS) delete process.env[key];

// ---------------------------------------------------------------------------
// 2. Server
// ---------------------------------------------------------------------------
process.env.NODE_ENV = "test";
// utils-port.ts parses this eagerly; pick a value it accepts.
// Tests use `new App(routes).instance` and never call .listen(), so the
// actual value only matters if your port parser rejects "0"/"4002".
process.env.PORT = "4002";
process.env.APP_URL = "http://localhost:4002";

// ---------------------------------------------------------------------------
// 3. Database
//    Locally: ALWAYS dev_db_test, regardless of shell/.env.
//    CI:      trust the workflow's DATABASE_URL.
// ---------------------------------------------------------------------------
if (process.env.CI) {
  if (!process.env.DATABASE_URL) {
    throw new Error("CI=true but DATABASE_URL is not set");
  }
} else {
  process.env.DATABASE_URL =
    "postgresql://postgres:postgres@127.0.0.1:5432/template_database?schema=public";
}

// ---------------------------------------------------------------------------
// 4. JWT
// ---------------------------------------------------------------------------
process.env.JWT_ACCESS_SECRET_KEY = "test-access-secret";
process.env.JWT_ACCESS_SECRET_KEY_EXPIRES_IN = "900"; // 15 minutes

process.env.JWT_REFRESH_SECRET_KEY = "test-refresh-secret";
process.env.JWT_REFRESH_SECRET_KEY_EXPIRES_IN = "604800"; // 7 days

// ---------------------------------------------------------------------------
// 5. Cookies
// ---------------------------------------------------------------------------
process.env.COOKIE_SECRET = "test-cookie-secret";

// ---------------------------------------------------------------------------
// 6. Defensive assertion: every key the Zod schema requires must be set.
//    If you add a field to `envSchema` in utils-env.ts and forget to set it
//    here, you get a loud failure instead of a silent .env fallback.
// ---------------------------------------------------------------------------
for (const key of SCHEMA_KEYS) {
  if (!process.env[key]) {
    throw new Error(
      `tests/setup.ts: required env var ${key} was not set. ` +
        `If you added a field to envSchema, add it here too.`,
    );
  }
}
