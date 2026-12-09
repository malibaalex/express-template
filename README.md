# express-auth-system

An Express 5 + TypeScript + Prisma (PostgreSQL) template with cookie-based JWT authentication.
Clone it, run it, and copy its structure for every new endpoint.

**What you get:** sign-up, sign-in, refresh-token rotation, logout and "me" endpoints · Zod validation ·
rate limiting · a Vitest + Supertest test suite that runs against a real database · GitHub Actions CI.

**Contents:**
[Requirements](#requirements) ·
[Quick start](#quick-start) ·
[Environment](#environment) ·
[Docker](#docker) ·
[API](#api) ·
[Project structure](#project-structure) ·
[Tests](#tests) ·
[CI](#ci) ·
[Adding an endpoint](#adding-an-endpoint) ·
[Scripts](#scripts)

## Requirements

- Node.js 24 or newer
- pnpm
- Docker (runs PostgreSQL for you)

## Quick start

```bash
pnpm install
cp .env.example .env              # values are listed in "Environment" below
docker compose up -d postgres     # start the dev database
pnpm prisma:generate              # generate the Prisma client
pnpm prisma:migrate               # create the tables
pnpm dev                          # start the server (auto-reloads)
```

Check that it works (the default port is `4001`):

```bash
curl http://localhost:4001/

curl -c cookies.txt -X POST http://localhost:4001/api/auth/sign-up \
  -H "Content-Type: application/json" \
  -d '{"email":"me@example.com","fullName":"Me","password":"Password123!"}'

curl -b cookies.txt http://localhost:4001/api/auth/me
```

## Environment

All variables are read in one place: `src/core/utils/utils-env.ts`.
Your `.env` (copied from `.env.example`) can look like this:

```bash
NODE_ENV=development
PORT=4001
APP_URL=http://localhost:4001

# Used by docker-compose.yml to create the database
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_DB=template_database

DATABASE_URL=postgresql://postgres:postgres@localhost:5432/template_database?schema=public

# Use long random values in production: openssl rand -base64 48
COOKIE_SECRET=change-me-to-a-long-random-string
JWT_ACCESS_SECRET_KEY=change-me-to-a-long-random-string
JWT_ACCESS_SECRET_KEY_EXPIRES_IN=900        # seconds (15 minutes)
JWT_REFRESH_SECRET_KEY=change-me-to-another-long-random-string
JWT_REFRESH_SECRET_KEY_EXPIRES_IN=604800    # seconds (7 days)
```

The access and refresh secrets must be different from each other.

## Docker

`docker-compose.yml` starts **two** PostgreSQL databases so the tests can never touch your dev data:

```yaml
services:
  postgres: # your dev database
    image: postgres:17-alpine
    container_name: dev_postgres
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data # keeps your data between restarts

  postgres-test: # used only by the tests
    image: postgres:17-alpine
    container_name: test_postgres
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}_test # a different database name
    ports:
      - "5433:5432" # a different port
    tmpfs:
      - /var/lib/postgresql/data # data lives in memory and disappears on stop

volumes:
  pgdata:
```

| Service         | Port   | Database                 | Data kept?        |
| --------------- | ------ | ------------------------ | ----------------- |
| `postgres`      | `5432` | `template_database`      | yes (`pgdata`)    |
| `postgres-test` | `5433` | `template_database_test` | no, starts empty  |

```bash
docker compose up -d postgres          # dev
docker compose up -d postgres-test     # tests
docker compose down                    # stop everything (dev data is kept)
docker compose down -v                 # stop and also delete dev data
```

## API

Every route lives under `/api/auth`. Every response has the same shape:

```json
{ "status": 200, "message": "success", "timestamp": "2026-01-01T00:00:00.000Z", "requestId": null, "data": {} }
```

| Method | Path       | Needs                   | Rate limit | Success | Errors             |
| ------ | ---------- | ----------------------- | ---------- | ------- | ------------------ |
| POST   | `/signup`  | nothing                 | 5 / 15 min | 201     | 400, 409, 429      |
| POST   | `/signin`  | nothing                 | 5 / 15 min | 200     | 400, 401, 403, 429 |
| POST   | `/refresh` | refresh cookie          | 20 / 5 min | 200     | 401, 429           |
| POST   | `/signout` | nothing                 | none       | 200     |                    |
| GET    | `/me`      | access cookie or Bearer | none       | 200     | 401                |

How auth works:

- Sign-up and sign-in set two HttpOnly cookies: `access_token` (short-lived) and `refresh_token` (long-lived).
  `/me` also accepts `Authorization: Bearer <access token>`.
- `refresh` swaps the refresh token for a new one each time, so an old token stops working.
  Refresh tokens are stored hashed in the database, one row per session.
- Every protected request re-reads the user from the database, so a suspended user loses access at once.
- Only `ACTIVE` users can sign in. Wrong password and unknown email give the same 401.
- The password hash is never returned: responses go through `UserMapper.toPublic`.
- Rate limits are counted per IP (plus the email in the body) and kept in memory. Over the limit you get `429` and a `Retry-After` header.

## Project structure

```
src/
├── server.ts                  # entry point
├── app/
│   ├── app.ts                 # Express app: parsers, logger, routes, 404, error handler
│   ├── controllers/user/      # one controller per endpoint
│   │   └── lib/               # shared base class + cookie / token / password helpers
│   ├── mappers/               # database row -> what the client sees
│   ├── middlewares/           # authenticated user, email check
│   ├── routes/                # route definitions
│   └── validators/            # Zod schemas and rules
├── core/
│   ├── base/                  # base classes: controller, middleware, route, validator, rate limiter
│   └── utils/                 # env, logger, constants
├── database/
│   ├── services/              # one class per database query
│   └── system/                # Prisma client + base service
└── types/
prisma/                        # schema + migrations
tests/                         # see "Tests"
```

A request travels through these layers, in this order:

```
route -> rate limit -> validator -> middlewares -> controller -> service -> database
```

Rules the code follows:

- **Services only talk to the database.** Hashing, tokens, cookies and response shaping happen in controllers.
- Every folder exposes its classes through `index.ts` (`User.FindByEmail.call(...)`, `UserControllers.SignUp`).
- File names read `<area>-<action>`: `user-find-by-email.ts`, `user-signin-controller.ts`, `validator-user.ts`.
- `@/` in imports means `src/`.

## Tests

The tests send real HTTP requests to the app (Supertest) and check the real database. Nothing is mocked except the rate limiter.

### Run them

```bash
docker compose up -d postgres-test     # the test database
cp .env.test.example .env.test         # test settings (see below)
pnpm test
```

Run a single file with `pnpm vitest run tests/auth/signin.test.ts`.

### How it is set up

Dependencies (`vitest`, `vite`, `supertest`, `@types/supertest`) are already in `package.json`. Then four pieces:

| File                   | What it does                                                                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `.env.test`            | Settings for tests. Same variables as `.env`, but `DATABASE_URL` points to the test database (port `5433`).                                 |
| `vitest.config.ts`     | Loads `.env.test` into the tests, runs test files one after another (they share one database) and registers the two setup files below.      |
| `tests/global-setup.ts`| Runs **once** before everything. Stops with an error unless the database name contains `test`, then applies the migrations.                   |
| `tests/setup.ts`       | Runs before **each** test file. Replaces the rate limiter with a pass-through, otherwise tests would hit `429` after a few requests.          |

`.env.test` looks like this:

```bash
NODE_ENV=test
PORT=0
APP_URL=http://localhost:3000
DATABASE_URL=postgresql://postgres:postgres@localhost:5433/template_database_test?schema=public
COOKIE_SECRET=test-cookie-secret-at-least-32-characters
JWT_ACCESS_SECRET_KEY=test-access-secret-at-least-32-characters
JWT_ACCESS_SECRET_KEY_EXPIRES_IN=900
JWT_REFRESH_SECRET_KEY=test-refresh-secret-at-least-32-characters
JWT_REFRESH_SECRET_KEY_EXPIRES_IN=604800
```

The `.env` file is never read during tests, so the dev database is safe.
Change the username and password in `DATABASE_URL` if yours differ from the Docker defaults.

### What is in `tests/`

```
tests/
├── global-setup.ts        # once: safety check + migrations
├── setup.ts               # each file: disable rate limiting
├── app.test.ts            # welcome route, 404, 405
├── auth/                  # one file per endpoint: signup, signin, refresh, signout, me
├── middlewares/           # authenticated-user, existing-email, rate-limit
└── lib/                   # helpers shared by the tests
```

The helpers in `tests/lib/`:

| File           | Use it to                                                                          |
| -------------- | ---------------------------------------------------------------------------------- |
| `app.ts`       | Get the Express app to send requests to                                            |
| `routes.ts`    | Keep every URL in one place (`ROUTES.signIn`, ...)                                 |
| `db.ts`        | `resetDb()` empties the tables, `closeDb()` disconnects, `prisma` reads the data   |
| `factories.ts` | `createUser()` inserts a ready-to-use user                                         |
| `auth.ts`      | `signIn()` gets real tokens, `makeToken()` builds expired or forged ones, cookie helpers |
| `probe.ts`     | Test one middleware alone on a tiny app                                            |

### What a test looks like

Every endpoint test follows the same four steps: reset the database, create data, call the endpoint, check the response and the database.

```ts
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { app } from "@tests/lib/app.js";
import { closeDb, prisma, resetDb } from "@tests/lib/db.js";
import { createUser } from "@tests/lib/factories.js";
import { ROUTES } from "@tests/lib/routes.js";

describe("POST /api/auth/signin", () => {
  beforeEach(resetDb); // 1. start from empty tables
  afterAll(closeDb);

  it("signs in a user", async () => {
    const { user, password } = await createUser(); // 2. create data

    const res = await request(app) // 3. call the endpoint
      .post(ROUTES.signIn)
      .send({ email: user.email, password });

    expect(res.status).toBe(200); // 4. check the response...
    expect(await prisma.refreshToken.count()).toBe(1); // ...and the database
  });
});
```

### What is covered

- **Endpoints** (`tests/auth`): success, bad input (400), wrong credentials (401/403), duplicate email (409), token rotation and reuse, logout, cookie settings, and that the password never leaks.
- **Middlewares** (`tests/middlewares`): the authenticated-user check against forged, expired, tampered and unsigned tokens and against deleted or suspended users; the existing-email check; and the rate limiter itself (limit, `429`, `Retry-After`, window reset).
- **App** (`tests/app.test.ts`): welcome route, 404 and 405.

### If something fails

| Message                                                | Fix                                                                                                  |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `Refusing to run tests: DATABASE_URL points at "..."`  | `.env.test` is missing or has the dev URL. Also check `echo $DATABASE_URL`: a shell variable wins over files. |
| `ECONNREFUSED` / cannot reach the database             | Start it: `docker compose up -d postgres-test`.                                                      |
| Every auth test returns 404                            | The URLs in `tests/lib/routes.ts` do not match the route paths in `src/app/routes/user-routes.ts`.   |

To migrate the test database by hand: `NODE_ENV=test pnpm prisma:deploy`.

## CI

`.github/workflows/ci.yml` runs on every push and pull request to `develop`, and once a week. It has three jobs that run in parallel:

| Job        | What it does                                                          |
| ---------- | --------------------------------------------------------------------- |
| `check`    | `pnpm check` (lint, formatting, types) and `pnpm build`                |
| `test`     | Starts a PostgreSQL container, applies migrations, runs `vitest`      |
| `security` | `pnpm audit` for vulnerable dependencies                              |

The `test` job is the same as running the tests on your machine, written as a workflow:

```yaml
# Same variables as .env.test: CI has no .env files, so we set them here.
env:
  NODE_ENV: test
  PORT: 0
  APP_URL: http://localhost:3000
  DATABASE_URL: postgresql://postgres:postgres@localhost:5433/template_database_test?schema=public
  COOKIE_SECRET: test-cookie-secret-at-least-32-characters
  JWT_ACCESS_SECRET_KEY: test-access-secret-at-least-32-characters
  JWT_ACCESS_SECRET_KEY_EXPIRES_IN: 900
  JWT_REFRESH_SECRET_KEY: test-refresh-secret-at-least-32-characters
  JWT_REFRESH_SECRET_KEY_EXPIRES_IN: 604800

jobs:
  test:
    runs-on: ubuntu-24.04
    services:
      postgres: # the same database as the postgres-test service in docker-compose
        image: postgres:17
        env:
          POSTGRES_USER: postgres
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: template_database_test
        ports:
          - 5433:5432
        options: >-
          --health-cmd "pg_isready -U postgres"
          --health-interval 5s
          --health-retries 10
    steps:
      - uses: actions/checkout@v5
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v5
        with:
          node-version: 24
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm prisma:generate
      - run: pnpm prisma:deploy
      - run: pnpm exec vitest run
```

Why it works the same as locally: the database is exposed on port `5433` with the same name, so `DATABASE_URL` is identical, and a real environment variable always wins over `.env.test`.
To get the same result before pushing, run `pnpm check` , `pnpm test` , `pnpm build` and `pnpm audit --audit-level high`.

## Adding an endpoint

A request goes `route -> validator -> middleware -> controller -> service`, so a new endpoint touches those places.
Example: `PATCH /api/auth/me`, which lets a signed-in user change their full name.
It reuses the existing `User.Update` service and `userSchemas.update` schema, so there are five small steps.

**1. Validation rule** in `src/app/validators/validator-user.ts`:

```ts
export const userRules = {
  // ...existing rules
  updateMe: [{ source: "body", schema: userSchemas.update }],
} satisfies Record<string, Rule[]>;
```

**2. Controller** in `src/app/controllers/user/user-update-me-controller.ts`. Controllers extend the feature's base class, which already gives you `this.UserService` and `this.Mapper`:

```ts
import type { Request, Response } from "express";

import type { UpdateUserInput } from "@/app/validators/validator-user.js";

import UserBaseController from "./lib/index.js";

class UpdateMeUserController extends UserBaseController {
  protected async module(req: Request, res: Response): Promise<Response> {
    const current = req.currentUser; // set by the AuthenticatedUser middleware
    if (!current) return this.respond(res, "UNAUTHORIZED");

    const user = await this.UserService.Update.call({
      id: current.id,
      data: req.body as UpdateUserInput,
    });

    return this.respond(res, "SUCCESS", { data: this.Mapper.toPublic(user) });
  }
}

export default UpdateMeUserController;
```

**3. Register it** in `src/app/controllers/user/index.ts`:

```ts
const UserControllers = {
  // ...existing controllers
  UpdateMe: new UpdateMeUserController(),
};
```

**4. Route** in `src/app/routes/user-routes.ts`. Order matters: put protection first, then validation.

```ts
new BaseRoute(AUTH_PATH, {
  method: "patch",
  route: "/me",
  middlewares: [
    AuthMiddlewares.AuthenticatedUser.handler,
    Validator.use(...userRules.updateMe),
  ],
  controller: UserControllers.UpdateMe,
}),
```

Add a rate limit (`RateLimit.create({ limit: 20, minutes: 5 }).middleware`) at the start of `middlewares` for routes that can be abused.

**5. Test** in `tests/auth/update-me.test.ts`, following the four steps from [What a test looks like](#what-a-test-looks-like):

```ts
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { app } from "../lib/app.js";
import { cookieHeader, signIn } from "../lib/auth.js";
import { closeDb, resetDb } from "../lib/db.js";
import { createUser } from "../lib/factories.js";
import { ROUTES } from "../lib/routes.js";

describe("PATCH /api/auth/me", () => {
  beforeEach(resetDb);
  afterAll(closeDb);

  it("updates the full name", async () => {
    const { user, password } = await createUser();
    const session = await signIn(app, user.email, password);

    const res = await request(app)
      .patch(ROUTES.me)
      .set("Cookie", cookieHeader({ access_token: session.accessToken }))
      .send({ fullName: "New Name" });

    expect(res.status).toBe(200);
    expect(res.body.data.fullName).toBe("New Name");
  });

  it("returns 401 without a token", async () => {
    const res = await request(app).patch(ROUTES.me).send({ fullName: "New Name" });

    expect(res.status).toBe(401);
  });

  it("returns 400 for an invalid name", async () => {
    const { user, password } = await createUser();
    const session = await signIn(app, user.email, password);

    const res = await request(app)
      .patch(ROUTES.me)
      .set("Cookie", cookieHeader({ access_token: session.accessToken }))
      .send({ fullName: "A" });

    expect(res.status).toBe(400);
  });
});
```

Then run `pnpm check && pnpm test`.

### Adding a whole new feature (new table)

Do the same five steps for the new feature, with these extra steps first:

1. Add the model to `prisma/schema.prisma`, then run `pnpm prisma:migrate` and `pnpm prisma:generate`.
2. Create the services in `src/database/services/<feature>/`, one class per query, and expose them from `index.ts`:

   ```ts
   class PostCreateService extends BaseService<Prisma.PostUncheckedCreateInput, Post> {
     protected async transaction(data: Prisma.PostUncheckedCreateInput): Promise<Post> {
       return this.database.post.create({ data });
     }
   }

   // services/post/index.ts
   const Post = { Create: new PostCreateService() };
   export default Post;
   ```

3. Add `validator-<feature>.ts`, `mapper-<feature>.ts`, a `controllers/<feature>/` folder with its own `lib/index.ts` base class, and a `<feature>-routes.ts` file.
4. Register the new routes in `src/app/routes/index.ts`:

   ```ts
   const routes: IRoute[] = [...Object.values(UserRoutes), ...Object.values(PostRoutes)];
   ```

## Scripts

| Script                 | Description                                       |
| ---------------------- | ------------------------------------------------- |
| `pnpm dev`             | Start in watch mode                               |
| `pnpm build`           | Generate Prisma client, compile, fix `@/` paths   |
| `pnpm start`           | Run the build (`dist/server.js`)                  |
| `pnpm test`            | Run the tests once                                |
| `pnpm test:watch`      | Run the tests and re-run on change                |
| `pnpm test:coverage`   | Tests with coverage (needs `@vitest/coverage-v8`) |
| `pnpm typecheck`       | Check types in source and tests                   |
| `pnpm lint`            | ESLint                                            |
| `pnpm format`          | Format with Prettier                              |
| `pnpm format:check`    | Check formatting only                             |
| `pnpm check`           | lint + format check + typecheck                   |
| `pnpm prisma:generate` | Generate the Prisma client                        |
| `pnpm prisma:migrate`  | Create and apply a migration (dev)                |
| `pnpm prisma:deploy`   | Apply existing migrations                         |
| `pnpm prisma:seed`     | Seed script (none configured yet)                 |

## License

ISC