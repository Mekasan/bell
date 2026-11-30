# Product Catalog with Wishlist

## Overview

A small store front for "The Tech Library": a NestJS API serves a catalog of products from a JSON file, and a React + Material UI app lets you browse it and keep a wishlist.

Core features:

- Product catalog with name, type, price and image.
- Filter by product type (Electronics, Books, Clothing).
- Add to wishlist from every product card; the wishlist is kept in memory on the backend.

All four extension tasks are implemented:

1. **Wishlist page** — `/wishlist` lists the wishlisted products; the header link shows the item count.
2. **Remove from wishlist** — from the catalog card or the wishlist page.
3. **Search** — case-insensitive search by product name, debounced and kept in the URL together with the type filter.
4. **Duplicate prevention** — adding a product twice returns `409 ALREADY_IN_WISHLIST`.

## Quick start

### Prerequisites

- **Node.js >= 22.22.0.** React Router 8 requires it. `.nvmrc` pins major 22, so `nvm use` works if your installed 22.x is recent enough.
- **pnpm 9**, activated through Corepack: `corepack enable`. The exact version comes from `packageManager` in `package.json`.

### Install and run

```bash
corepack enable
pnpm install
pnpm dev
```

| App      | URL                       |
| -------- | ------------------------- |
| Frontend | http://localhost:5173     |
| Backend  | http://localhost:3000/api |

No `.env` file is needed for local development: the defaults match the `.env.example` files (see [Configuration](#configuration)).

### Root scripts

Run every script from the repository root.

| Script              | What it does                                                                 |
| ------------------- | ---------------------------------------------------------------------------- |
| `pnpm dev`          | Builds `shared`, then runs shared (watch), backend and frontend              |
| `pnpm dev:backend`  | Backend only (needs `shared` built, see the note below)                      |
| `pnpm dev:frontend` | Frontend only (needs `shared` built, see the note below)                     |
| `pnpm build`        | Builds all workspaces                                                        |
| `pnpm test`         | Builds `shared`, then runs Vitest in every workspace                         |
| `pnpm typecheck`    | Builds `shared`, then runs `tsc --noEmit` in every workspace                 |
| `pnpm lint`         | ESLint in every workspace                                                    |
| `pnpm format`       | Formats the repository with Prettier                                         |
| `pnpm format:check` | Prettier check (what CI runs)                                                |
| `pnpm mutation`     | Builds `shared`, then runs Stryker on shared and backend (opt-in, not in CI) |

The apps import `@catalog/shared` from its build output. `pnpm dev`, `pnpm test` and `pnpm typecheck` build the shared package first, so on a clean clone run them from the root before running any app script on its own (for example `pnpm --filter backend test`). The CI workflow in `.github/workflows/ci.yml` runs `format:check`, `lint`, `typecheck`, `test` and `build`.

## Configuration

Both apps validate their environment with zod at startup and fail with a message naming the variable when a value is invalid. A blank value counts as unset.

**Backend** (`apps/backend/.env.example`)

| Variable      | Default                 | Meaning                                   |
| ------------- | ----------------------- | ----------------------------------------- |
| `PORT`        | `3000`                  | Port the API listens on (integer 1–65535) |
| `CORS_ORIGIN` | `http://localhost:5173` | The single browser origin allowed by CORS |
| `NODE_ENV`    | `development`           | `development`, `test` or `production`     |

**Frontend** (`apps/frontend/.env.example`)

| Variable       | Default                     | Meaning                                                                                |
| -------------- | --------------------------- | -------------------------------------------------------------------------------------- |
| `VITE_API_URL` | `http://localhost:3000/api` | Base URL of the API (http or https). Required in a production build; no default there. |

## API

All routes are prefixed with `/api`. Request input is validated with the shared zod schemas.

| Method | Path                        | Success                    | Errors                                                                     |
| ------ | --------------------------- | -------------------------- | -------------------------------------------------------------------------- |
| GET    | `/store-name`               | 200 `{ name }`             | —                                                                          |
| GET    | `/products?type&search`     | 200 `{ items: Product[] }` | 400 `VALIDATION_ERROR` (unknown type, search > 100 characters)             |
| GET    | `/wishlist`                 | 200 `{ items: Product[] }` | —                                                                          |
| POST   | `/wishlist` `{ productId }` | 201 `{ item: Product }`    | 400 `VALIDATION_ERROR`, 404 `PRODUCT_NOT_FOUND`, 409 `ALREADY_IN_WISHLIST` |
| DELETE | `/wishlist/:productId`      | 204                        | 400 `VALIDATION_ERROR`, 404 `NOT_IN_WISHLIST`                              |
| any    | unknown route               | —                          | 404 `NOT_FOUND`                                                            |
| any    | unexpected failure          | —                          | 500 `INTERNAL_ERROR` (generic message; details only in the server log)     |

A `Product` is `{ id: number, name: string, type: "Electronics" | "Books" | "Clothing", price: number, image: string }`.

Every error has the same shape:

```ts
{ statusCode: number, code: ErrorCode, message: string, details?: { path: string, message: string }[] }
```

Example: `GET /api/products?type=Toys`

```json
{
  "statusCode": 400,
  "code": "VALIDATION_ERROR",
  "message": "Request validation failed",
  "details": [
    {
      "path": "type",
      "message": "Must be one of: Electronics, Books, Clothing"
    }
  ]
}
```

## Architecture

```
packages/shared     zod schemas, inferred types and error codes: the one API contract both apps import.
                    Built twice (ESM + CommonJS) because Nest runs as CommonJS and Vite needs ESM.
apps/backend/src
  config/           Env schema; the app refuses to start on invalid config.
  common/           Zod validation pipe, AppException, the global filter that produces every ApiError,
                    request-body error mapping.
  products/         Feature module: controller → service → repository (loads and validates products.json).
  wishlist/         Feature module: controller → service → WishlistRepository interface with an
                    in-memory implementation, so storage can change without touching the service.
  data/             products.json (10 products).
apps/frontend/src
  app/              Providers, router, theme, layout, error boundary: wiring only.
  features/catalog  Catalog page, type filter, search field, product query in the URL.
  features/wishlist Wishlist page and the wishlist hook (queries, optimistic mutations); public entry index.ts.
  shared/           Feature-agnostic code: API client and error mapping, env config, notifications,
                    reusable UI (product card, grid, states), test utilities.
```

Why this shape: the contract lives in one place, so a change to a schema is a type error on both sides. The backend follows Nest feature modules; the repository interface is the seam for a database. The frontend is grouped by feature, `app/` only wires things together, and `shared/` never imports from a feature.

## Key decisions and trade-offs

- **Server-side filtering and search.** The client sends `type` and `search`; the server filters. With 10 products client-side filtering would also work. Filtering on the server keeps the client simple and is where database filtering and pagination would go later. It also keeps one source of truth for the matching rules.
- **`{ items }` envelope** for lists instead of a bare array, so pagination or metadata can be added later without a breaking change.
- **409 on duplicate add instead of an idempotent PUT.** The brief asks for an error on duplicates, so `POST /wishlist` returns `409 ALREADY_IN_WISHLIST`. An idempotent `PUT /wishlist/:productId` would be a reasonable alternative in a real API.
- **Optimistic updates with per-item rollback.** The heart toggles at once; if the request fails, only that product is restored. If the server says the item is already in the desired state (409 on add, 404 on remove), there is no rollback: the UI is already correct.
- **Serialised wishlist mutations.** Wishlist requests run one at a time (`scope: { id: 'wishlist' }`), so a rollback of a failed toggle cannot undo a different, successful one, and the list is refetched once the last mutation settles.
- **Unified error format.** Every backend error, including unknown routes, invalid bodies and crashes, goes through one filter and has the `ApiError` shape; internals stay in the server log. The frontend maps each error code to a fixed user-facing message and never shows the server's text. Page load failures render inline with a retry; action failures show a snackbar.
- **Request-body errors and helmet.** Malformed JSON, oversized bodies, unsupported encodings and charsets return `ApiError` responses (400/413/415) instead of Express's default HTML. `helmet` sets the security headers.
- **Direct backend URL with CORS, no Vite proxy.** The frontend calls `VITE_API_URL` directly, so CORS is exercised in development exactly as in production.
- **No virtualization or pagination.** With 10 products they would add complexity without benefit; the `{ items }` envelope leaves room for pagination.

Details, including the options considered, are in the decision logs: [00-planning](.claude/specs/00-planning/decisions.md), [01-foundation](.claude/specs/01-foundation/decisions.md), [02-backend](.claude/specs/02-backend/decisions.md), [03-frontend](.claude/specs/03-frontend/decisions.md).

## Assumptions

- There are no users in scope, so there is one global in-memory wishlist; it resets when the backend restarts.
- Prices are in USD.
- The `image` field is in `products.json` although the brief lists only `id`, `name`, `type` and `price`; I use it on the product cards and validate it as an http(s) URL.
- An unknown product type in the query is a client error: `400 VALIDATION_ERROR`, not an empty list.
- Product types are a fixed enum in the shared schema; a new type needs a schema change.

## Testing

Each step followed spec → tests → code: a spec with numbered acceptance criteria, then tests written from the spec alone that had to fail for the right reason, then the implementation, which was not allowed to change the tests. During the tests phases the tests were also run against deliberately broken implementations to check that they catch real defects.

What is covered:

- **Shared:** every schema, including edge cases of ids, queries, image URLs and validation messages.
- **Backend:** unit tests for repositories, services and the validation pipe; HTTP tests with supertest for every endpoint, status code and error shape, CORS, security headers and malformed request bodies.
- **Frontend:** the HTTP layer and error mapping, env parsing, the wishlist hook (optimistic updates, rollback, serialisation), and pages and layout through Testing Library, including routing, search and filter in the URL, loading, empty and error states, notifications and accessibility (roles, names, focus).

Current run (`pnpm test`): **451 tests in 42 files**, all passing — shared 150 (6 files), backend 153 (18 files), frontend 148 (18 files).

### Mutation testing

[Stryker](https://stryker-mutator.io/) mutates the production code of `packages/shared` and `apps/backend` (tests, test helpers and `main.ts` excluded) and reruns the package's Vitest suite for each mutant, to show which changes in behaviour the tests would not notice.

```bash
pnpm mutation
```

It builds `shared`, then runs shared and backend. Reports go to `reports/mutation/index.html` in each package (gitignored). Runs are incremental, so a rerun only retests mutants affected by a change. A full run takes about 20 s for shared and 3 minutes for the backend (every backend mutant reruns the HTTP tests), so it is a separate opt-in script and not part of `pnpm test` or CI.

| Package | Mutants | Score   | Survived | No coverage | Break threshold |
| ------- | ------- | ------- | -------- | ----------- | --------------- |
| shared  | 58      | 100.00% | 0        | 0           | 95              |
| backend | 227     | 97.80%  | 5        | 0           | 95              |

The script fails if a score drops below its break threshold of 95 for both packages, which leaves room for a future equivalent mutant without weakening the guard. The first run scored 94.83% (shared) and 85.90% (backend) and found 30 real test gaps, for example image URL schemes that only start or end with `http`, an `HttpException` with a 5xx status, errors not from the body parser being passed on to the exception filter, and log messages that no test asserted. Tests now cover all of them. The 5 remaining backend survivors are equivalent mutants that cannot change behaviour: guards in the decompression-error check and a path separator for env variables that are always top-level. Each mutant is listed and classified in [05-mutation/progress.md](.claude/specs/05-mutation/progress.md). Mutation testing of the frontend is listed under improvements below.

## What I would improve with more time

- Rate limiting with `@nestjs/throttler`.
- HTTP caching for the catalog (`ETag` / `Cache-Control`); a server-side cache only once there is a database.
- Persistence behind `WishlistRepository` and a per-user wishlist with authentication.
- Pagination and virtualization for a large catalog.
- Playwright end-to-end tests with axe accessibility checks in CI.
- A Content-Security-Policy for the frontend.
- An OpenAPI document generated from the zod schemas.
- Prices in minor units (integer cents) instead of floats.
- CI actions pinned by commit SHA.
- One shared set of Nest app options for `main.ts` and the test app.
- Mutation testing on the frontend.

Smaller known items, each with a follow-up, are in [01-foundation/debt.md](.claude/specs/01-foundation/debt.md), [02-backend/debt.md](.claude/specs/02-backend/debt.md) and [03-frontend/debt.md](.claude/specs/03-frontend/debt.md).

## How I worked with AI

I planned the work with Claude in chat, then built it in Claude Code with role-separated subagents (test writer, implementer, three auditors), each step driven by my own prompts and committed by me after review. [PROMPTS.md](PROMPTS.md) holds the decisions I made, the AI contributions I accepted, and every prompt in order. The agents, skills, hooks and step specs are in [.claude/](.claude/), and the agent guide is [CLAUDE.md](CLAUDE.md).

## Time spent

Approximate, from git commit timestamps: the first commit is on 29 Nov 2026 at 16:39 and the last code commit on 30 Nov at 13:22, about 20.5 hours of wall-clock time that includes a night. The commits form two working sessions, about 2 hours on 29 Nov (16:39–18:39) and about 4 hours on 30 Nov (09:21–13:22), so roughly **6 hours** of work, plus planning in chat before the first commit and this README. It exceeds the suggested hour because the task asks how I work with AI, so I used my regular spec-driven, audited pipeline rather than a shortened one.

## Original brief

Build a product catalog with a wishlist in about an hour, as production-ready code: a NestJS backend serving 10 products from a JSON file with an in-memory wishlist, and a React + Material UI frontend with a type filter and an "Add to Wishlist" button. Optional extensions: a wishlist page, removal, search and duplicate prevention. AI use is allowed if documented, including all prompts.
