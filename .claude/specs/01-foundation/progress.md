# 01-foundation — progress

## Baseline

Recorded on the untouched scaffold, after deleting `apps/frontend/dist`, before any step-01 change. Node v22.22.0, pnpm 9.12.0 (via corepack).

| Command                         | Result | Notes                                                                                                                                                                     |
| ------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `corepack enable`               | pass   | Corepack downloaded pnpm 9.12.0 as pinned in `packageManager`.                                                                                                            |
| `pnpm install --ignore-scripts` | pass   | 538 packages resolved, lockfile unchanged.                                                                                                                                |
| `pnpm test`                     | pass   | frontend: 1 file, 2 tests; backend: 2 files, 4 tests. Backend vitest warns: "`esbuild` option is set to false, but `oxc` option was not set to false".                    |
| `pnpm lint`                     | pass   | backend and frontend lint clean (2 of 3 workspace projects; the root has no `lint` script).                                                                               |
| `pnpm build`                    | pass   | backend `nest build`; frontend `tsc -b && vite build` (Vite 8.0.8). The rebuilt `apps/frontend/dist` is byte-identical to the shipped one (`index-Cu5ZDVql.js`, no diff). |

Side effects of the baseline build: `apps/backend/dist/` (including compiled `*.spec` files), `apps/frontend/dist/` and `tsconfig.tsbuildinfo` in both apps. There is no `.gitignore` yet (step-01 task 1).

## Done

Implement phase: all plan tasks 1-7.

- Hygiene: `.gitignore` merged, `.nvmrc` (22), `.prettierrc` (`singleQuote`), `engines.node` `^20.19.0 || >=22.13.0`, `format` / `format:check` cover `apps` and `packages`.
- `typecheck` in every workspace and at the root (frontend also checks `tsconfig.node.json`).
- Backend: `tsconfig.build.json` (no spec/test files) wired through `nest-cli.json`; vitest `oxc: false` removes the esbuild warning, SWC transform unchanged.
- `packages/shared` (`@catalog/shared`): schemas, types, `ErrorCode`, dual ESM/CJS build with `exports` map, tests run via vitest.
- Wiring: both apps depend on `@catalog/shared` (`workspace:*`) and `zod ^4.3.6`; controller, service and `App` use `StoreNameResponse`; root `predev`, `pretypecheck`, `pretest` build shared first.
- ESLint covers `packages/shared` through the existing root config (`pnpm lint` lints 3 packages).
- CI: `.github/workflows/ci.yml`.

## Check results (implement phase, clean state)

All workspaces' `node_modules`, `dist` and `*.tsbuildinfo` deleted, then `pnpm install --frozen-lockfile`.

| Command                                    | Result | Notes                                                                                                             |
| ------------------------------------------ | ------ | ----------------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`           | pass   | Lockfile updated once (new `packages/shared` importer), then frozen install works.                                |
| `pnpm format:check`                        | pass   | All matched files, including every test file.                                                                     |
| `pnpm lint`                                | pass   | 3 workspace projects.                                                                                             |
| `pnpm typecheck`                           | pass   | shared, backend, frontend (incl. `tsconfig.node.json`).                                                           |
| `pnpm test`                                | pass   | shared 5 files / 74 tests, backend 4 / 7, frontend 1 / 2. No warnings (esbuild/oxc one gone).                     |
| `pnpm build`                               | pass   | shared, backend (no spec files in dist), frontend.                                                                |
| AC-10 `pnpm dev` + curl                    | pass   | `/api/store-name` returned `{"name":"The Tech Library"}` (200), `localhost:5173` 200; stopped, no processes left. |
| AC-11 `node apps/backend/dist/main` + curl | pass   | same JSON (200); `find apps/backend/dist -name '*spec*' -o -name '*test*'` empty; stopped.                        |

## Deviations from plan

- Task 1 amended in the implement-phase prompt: a tracked `.gitignore` already exists (it ignores `node_modules`, `.idea`, `apps/backend/dist`, `apps/frontend/dist`), so the required entries are merged into it instead of creating a new file, and `.idea/` and `.claude/settings.local.json` are also ignored.
- Root `pretypecheck` / `pretest` / `predev` build shared first (plan only names `predev`): backend typecheck and tests resolve `@catalog/shared` through `dist`, so a clean clone needs it built. See `decisions.md`.
- `.gitignore` also lists `*.tsbuildinfo`, so the tsbuildinfo files in the apps are now ignored.

## Tests

Written in the tests phase from `plan.md` only. Shared suites cannot resolve `./index` and backend suites cannot resolve `@catalog/shared`, which is the expected red state.

| AC   | Test file                                      | Test names                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1 | `packages/shared/src/product.test.ts`          | `ProductTypeSchema` › `AC-1: accepts the product type %s` (Electronics, Books, Clothing); `AC-1: rejects the value "%s"` (books, ELECTRONICS, clothing, Toys, empty, " Books"); `AC-1: rejects a non-string value`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| AC-2 | `packages/shared/src/product.test.ts`          | `ProductSchema` › `AC-2: accepts a valid product unchanged`; `AC-2: accepts a price of zero`; `AC-2: rejects the non-positive id %d` (0, -1); `AC-2: rejects a non-integer id`; `AC-2: rejects an empty name`; `AC-2: rejects a negative price`; `AC-2: rejects the invalid image URL "%s"` (3 cases); `AC-2: rejects an unknown product type`; `ProductListSchema` › `AC-2: accepts a list of valid products`; `AC-2: rejects a list containing an invalid product`                                                                                                                                                                                                                                                         |
| AC-3 | `packages/shared/src/catalog.test.ts`          | `ProductQuerySchema` › `AC-3: accepts an empty query with both fields undefined`; `AC-3: accepts a type without a search`; `AC-3: accepts a search without a type`; `AC-3: accepts both a type and a search`; `AC-3: trims the search`; `AC-3: turns the blank search %j into undefined` (3 cases); `AC-3: accepts a search of exactly 100 characters`; `AC-3: rejects a search over 100 characters`; `AC-3: rejects the unknown type %j` (Toys, books); `AC-3: treats the blank type %j as no filter` (empty, " ", " \t\n"); `AC-3: keeps the search when the type is empty`; `AC-3: accepts a 100-character search surrounded by spaces and returns it trimmed`; `AC-3: rejects a search of 101 characters after trimming` |
| AC-4 | `packages/shared/src/wishlist.test.ts`         | `ProductIdParamSchema` › `AC-4: coerces the string "5" to the number 5`; `AC-4: rejects the path parameter %j` ("abc", "0", "-1", "1.5", "")                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| AC-5 | `packages/shared/src/wishlist.test.ts`         | `AddToWishlistSchema` › `AC-5: accepts { productId: 1 }`; `AC-5: rejects extra keys`; `AC-5: rejects a missing productId`; `AC-5: rejects a string productId`; `AC-5: rejects a non-integer productId`; `AC-5: rejects the non-positive productId %d` (0, -1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| AC-6 | `packages/shared/src/errors.test.ts`           | `ErrorCode` › `AC-6: maps every error code name to the same string value`; `AC-6: ErrorCodeSchema accepts %s` (6 codes); `AC-6: ErrorCodeSchema rejects an unknown code`; `ApiErrorSchema` › `AC-6: accepts an error without details`; `AC-6: accepts an error with details`; `AC-6: rejects an unknown code`; `AC-6: rejects a non-integer statusCode`; `AC-6: rejects details entries without a path`                                                                                                                                                                                                                                                                                                                      |
| AC-7 | `apps/backend/src/data/products.data.spec.ts`  | `products.json` › `AC-7: parses with ProductListSchema`; `AC-7: has unique product ids`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| AC-8 | `apps/backend/src/store-name.contract.spec.ts` | `GET /store-name contract` › `AC-8: the controller response matches the shared StoreNameResponseSchema`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| AC-8 | `packages/shared/src/store.test.ts`            | `StoreNameResponseSchema` › `AC-8: accepts a store name response`; `AC-8: rejects a response without a name`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| AC-8 | existing, unchanged                            | `apps/backend/src/app.controller.spec.ts`, `apps/backend/src/app.service.spec.ts`, `apps/frontend/src/App.test.tsx` (must keep passing); the type swap is verified by review                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

Also covered without an AC id: `ProductsResponseSchema`, `WishlistResponseSchema`, `WishlistItemResponseSchema` envelopes (`catalog.test.ts`, `wishlist.test.ts`).

### Check results (tests phase)

| Command                                              | Result              | Notes                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm test`                                          | fail (expected)     | backend: 2 new suites fail with `Cannot find package '@catalog/shared'`; the 2 scaffold suites (4 tests) pass. frontend: 1 file, 2 tests pass. The `esbuild: false` warning is still present (task 3).                                                                       |
| shared suites (run ad hoc with the backend's vitest) | fail (expected)     | all 5 files fail with `Cannot find module './index'`. `packages/shared` is not a workspace package yet, so `pnpm test` does not pick them up.                                                                                                                                |
| reference check (scratch, outside the repo)          | pass                | against a throwaway zod 4.3.6 implementation written literally from the plan: shared 5 files / 68 tests pass and `tsc --noEmit` passes; backend 4 files / 7 tests pass with `@catalog/shared` aliased to it. This shows the red state is caused only by the missing modules. |
| `pnpm lint` / `eslint` on new files                  | pass                | `npx eslint packages/shared/src apps/backend/src apps/frontend/src` clean.                                                                                                                                                                                                   |
| `pnpm format:check`                                  | fail (pre-existing) | fails on 13 untouched scaffold files because there is no Prettier config and the default is double quotes. With `--single-quote`, all files including the new tests pass.                                                                                                    |
| `pnpm typecheck`                                     | n/a                 | the script does not exist yet (task 2). The shared tests typecheck against the reference implementation.                                                                                                                                                                     |

### Open questions for the implement phase

- Resolved by the spec amendment (task 1): Prettier config: the scaffold and the new tests use single quotes, so a root `.prettierrc` with `"singleQuote": true` is needed (and `format`/`format:check` must also cover `packages/**`). Otherwise `format:check` cannot be green without reformatting test files, which the implementer may not touch.

### Spec amendment (reopened tests phase)

AC-3 was extended (empty `type` is no filter; the search limit applies after trimming) and task 1 now requires a root `.prettierrc` with `"singleQuote": true` covering `packages/**`. See `decisions.md`. The test-writer added 4 tests (6 cases) to `packages/shared/src/catalog.test.ts`; no other test file changed.

| Check                                       | Result          | Notes                                                                                                                                                                                                                                      |
| ------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| reference check (scratch, outside the repo) | pass            | throwaway implementation of the amended plan (zod 4.3.6): 5 files / 74 tests pass, `tsc --noEmit` passes.                                                                                                                                  |
| against the original, unamended schema      | fail (expected) | 5 of 20 catalog tests fail: the 3 blank-type cases, the empty type with a search, and the padded 100-character search. The 101-after-trim test passes there by design; a mutant without `.max(100)` makes it fail, so it guards the limit. |
| shared suites in the repo                   | fail (expected) | all 5 files fail only with `Cannot find module './index'`.                                                                                                                                                                                 |
| eslint / `prettier --check --single-quote`  | pass            | on `catalog.test.ts`.                                                                                                                                                                                                                      |

Open question from the test-writer: the tests assert only the parsed output (`z.infer`). If a later step types raw query input with `z.input`, the input type of `type` depends on how blank values are handled (for example `z.preprocess` widens it to `unknown`). Not blocking for step 01.

### Audit amendments (reopened tests phase)

AC-2 (image scheme limited to http/https) and AC-4 (canonical product id) were extended; see `## Amendments from the audit` in `plan.md`. Tests were added to the existing files only; no existing test changed.

| AC   | Test file                              | Test names                                                                                                                                                                                                                                |
| ---- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-2 | `packages/shared/src/product.test.ts`  | `ProductSchema` › `AC-2: rejects the non-http(s) image URL "%s"` (`javascript:alert(1)`, `ftp://example.com/a.jpg`, `data:image/png;base64,iVBORw0KGgo=`, `file:///etc/passwd`); `AC-2: accepts the http(s) image URL "%s"` (http, https) |
| AC-4 | `packages/shared/src/wishlist.test.ts` | `ProductIdParamSchema` › `AC-4: coerces the multi-digit string "123" to the number 123`; `AC-4: rejects the non-canonical path parameter %j` ("0x10", "1e3", " 5 ", "+5", "05")                                                           |

| Check                                        | Result          | Notes                                                                                                                                                                                                         |
| -------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| shared `vitest run` against the current code | fail (expected) | 9 failed / 77 passed. The 4 non-http(s) image cases fail with `expected [] to deeply equal [ [ 'image' ] ]`; the 5 non-canonical id cases fail with `expected true to be false`. The new positive cases pass. |
| eslint / `prettier --check` on changed files | pass            |                                                                                                                                                                                                               |
| shared `pnpm typecheck`                      | pass            |                                                                                                                                                                                                               |

Open questions for the fix phase:

- Ids beyond `Number.MAX_SAFE_INTEGER`: a digits-only check accepts `"99999999999999999999"`, which becomes an imprecise number, so two URLs could map to one id. The conservative implementation bounds the id to a safe integer; not asserted by a test.
- A digits-only regex must be fully anchored so `"5\n"` is rejected; not asserted by a test.
- Upper-case schemes (`HTTPS://…`), protocol-relative (`//host/a.jpg`) and `http:host` image URLs are unspecified and untested.
- `prettier .` will also check `PROMPTS.md` and `.claude/specs/01-foundation/audit.md`, which already fail at HEAD (Prettier rewrites the four-backtick fence of the `Step 01 — Audit` entry and reformats audit.md). Decide whether `.prettierignore` excludes them or they are reformatted; earlier `PROMPTS.md` entries must not be rewritten by hand.

### Audit amendments, round 2 (reopened tests phase)

AC-4 now also requires a safe-integer bound and full anchoring (`"5\n"`). AC-2 now requires a case-insensitive scheme check and the rejection of protocol-relative URLs. `.prettierignore` must also exclude `PROMPTS.md` and `.claude/specs/**/audit.md`. See `## Amendments from the audit` in `plan.md` and `decisions.md`. Tests were added to the existing files only; no existing test changed.

| AC   | Test file                              | Test names                                                                                                                                                                                                                                                                                                                         |
| ---- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-2 | `packages/shared/src/product.test.ts`  | `ProductSchema` › `AC-2: accepts the upper-case scheme image URL "HTTPS://example.com/a.jpg"`; `AC-2: rejects the protocol-relative image URL "//example.com/a.jpg"`                                                                                                                                                               |
| AC-4 | `packages/shared/src/wishlist.test.ts` | `ProductIdParamSchema` › `AC-4: rejects the path parameter "9007199254740992" above Number.MAX_SAFE_INTEGER`; `AC-4: rejects the path parameter "99999999999999999999" above Number.MAX_SAFE_INTEGER`; `AC-4: coerces "9007199254740991" to Number.MAX_SAFE_INTEGER`; `AC-4: rejects the path parameter "5" followed by a newline` |

| Check                                        | Result          | Notes                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| shared `vitest run` against the current code | fail (expected) | 10 failed: the 9 round-1 cases plus `"5\n"` (`expected true to be false`; `Number("5\n")` is `5`). The other 6 new cases pass already and are kept as regression guards.                                                                                                                                                                                            |
| regression guards vs. mutants (scratchpad)   | pass            | Large ids: zod 4.3.6 `z.number().int()` already rejects unsafe integers. The guards catch a `regex(/^[1-9]\d*$/).transform(Number)` with no bound. `HTTPS://` catches a raw-string case-sensitive check (`/^https?:\/\//`, `startsWith`). `//…` catches an optional-scheme regex `/^(https?:)?\/\//i`. `"5\n"` catches unanchored, start-only and `m`-flag regexes. |
| eslint / `prettier --check` on changed files | pass            |                                                                                                                                                                                                                                                                                                                                                                     |
| shared `pnpm typecheck`                      | pass            |                                                                                                                                                                                                                                                                                                                                                                     |

Notes for the fix phase:

- The safe-integer bound comes from `z.number().int()` (zod 4 enforces the safe range); piping the digit regex into `z.number().int().positive()` or adding `.max(Number.MAX_SAFE_INTEGER)` both satisfy the tests. A digit regex with a bare `transform(Number)` does not.
- `z.url({ protocol: /^https?$/ })` is correct for `HTTPS://…`, because the protocol is checked after URL normalisation lowercases it.
- No test can separate JS `$` (no `m` flag) from end-of-input anchoring, because both reject `"5\n"`.

## Audit fixes (implementation)

Done: `ProductSchema.image` is `z.url({ protocol: /^https?$/i })`; `ProductIdParamSchema` is `z.string().regex(/^[1-9]\d*$/).transform(Number).refine(Number.isSafeInteger)`; CI job has `permissions: contents: read`; shared `typecheck` runs `tsconfig.json`, `tsconfig.esm.json` and `tsconfig.cjs.json`; `tsconfig.esm.json` extends `tsconfig.json`; `module` field removed from `packages/shared/package.json`; shared lint covers `scripts/*.mjs` and `*.ts` config files (Node globals added in `eslint.config.mjs`), root lint also lints `eslint.config.mjs`; `format` / `format:check` use `prettier .` with a root `.prettierignore` (build output, lockfile, tsbuildinfo, coverage, `PROMPTS.md`, `.claude/specs/**/audit.md`).

Deviations: `prettier .` flagged `.claude/agents/implementer.md` and `.claude/agents/test-writer.md`; both were formatted with prettier (one-line change each). `*.tsbuildinfo` was also added to `.prettierignore`.

Checks: format:check, lint, typecheck, test (92 shared, 7 backend, 2 frontend) and build all green, no warnings.

## Step closed

R-1 and R-2 from the re-audit are fixed (config only, no test changes); R-3 moved to step 02; R-4 and R-5 are recorded in `debt.md`; R-6 is covered by the R-1 entry in `decisions.md`. No blocker or major findings remain.

| Check               | Result | Notes                                              |
| ------------------- | ------ | -------------------------------------------------- |
| `pnpm format:check` | pass   |                                                    |
| `pnpm lint`         | pass   | Now includes the backend and frontend config files |
| `pnpm typecheck`    | pass   |                                                    |
| `pnpm test`         | pass   | 101 tests: shared 92, backend 7, frontend 2        |
| `pnpm build`        | pass   | No warnings                                        |

Step 01-foundation is closed.
