# 05-mutation — progress

**Status: closed.** Final thresholds: `break: 95` for shared and backend (see "Threshold adjustment" below).

## Done

- AC-1: prompt logged in `PROMPTS.md` under `### Step 05 — Mutation testing` (a triple-backtick fence; the prompt contains only single backticks).
- AC-2: README wording replaced; recorded in `04-readme/decisions.md`.
- AC-3: this folder.
- AC-4: `@stryker-mutator/vitest-runner@10.1.1` peer range is `vitest >=2.0.0`, which includes our 4.1.4. Core and runner 10.1.1 added as dev dependencies of `packages/shared` and `apps/backend`.
- AC-5, AC-6: `stryker.config.json` in both packages; `mutation` scripts in both packages and at the root (`pnpm mutation`: build shared → shared → backend). `reports/` and `.stryker-tmp/` gitignored.
- AC-7: not in CI or `pnpm test`; reason in `decisions.md`.
- AC-8: the backend runs under Stryker with SWC; no blocker.
- AC-9: `break: 90` (shared, score 94.83) and `break: 85` (backend, score 85.90). Verified: the root script reports "Final mutation score … is greater than or equal to break threshold" for both.
- AC-10: below. No test was written or changed.
- AC-11: README section "Mutation testing" under Testing.
- AC-12: checks below.

## Results

Initial run (before the gaps were closed; see "Closing the gaps" below for the current scores):

| Package | Mutants | Killed | Timeout | Survived | No coverage | Score  | Score (covered) | `break` | Full run   |
| ------- | ------- | ------ | ------- | -------- | ----------- | ------ | --------------- | ------- | ---------- |
| shared  | 58      | 55     | 0       | 3        | 0           | 94.83% | 94.83%          | 90      | ~25 s      |
| backend | 227     | 154    | 41      | 25       | 7           | 85.90% | 88.64%          | 85      | 4 min 27 s |

Incremental rerun of both with nothing changed (`pnpm mutation`, including the shared build): 59 s, all 285 results reused.

## Surviving and no-coverage mutants (initial run)

Class **a** = equivalent (cannot be killed). Class **b** = real test gap. IDs are Stryker mutant ids from the incremental report.

### shared

| ID  | Status   | Location        | Mutation                                      | Class | Reason / untested behaviour                                                                                                                   |
| --- | -------- | --------------- | --------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 34  | Survived | `product.ts:24` | image protocol `/^https?$/i` → `/https?$/i`   | b     | A scheme that only ends in `http`/`https` (e.g. `git+https://…`) is rejected — no test uses such a scheme.                                    |
| 35  | Survived | `product.ts:24` | image protocol `/^https?$/i` → `/^https?/i`   | b     | A scheme that only starts with `http` (e.g. `https2://…`, `httpx://…`) is rejected — no test uses such a scheme.                              |
| 46  | Survived | `wishlist.ts:9` | `issue.code === 'unrecognized_keys'` → `true` | b     | A non-object `AddToWishlistSchema` input reports "Must be a JSON object"; shared tests only assert that raw zod text is absent, not the text. |

### backend

| ID  | Status     | Location                     | Mutation                                                  | Class | Reason / untested behaviour                                                                                                                                                                        |
| --- | ---------- | ---------------------------- | --------------------------------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 33  | Survived   | `api-exception.filter.ts:28` | `getStatus() < 500` → `true`                              | b     | An `HttpException` with a 5xx status (e.g. 503) becomes 500 `INTERNAL_ERROR` and is logged — only 4xx exceptions are tested.                                                                       |
| 34  | Survived   | `api-exception.filter.ts:28` | `<` → `<=`                                                | b     | Boundary: an `HttpException` with exactly 500 (`InternalServerErrorException`) is treated as unexpected, not as a client error.                                                                    |
| 47  | Survived   | `api-exception.filter.ts:57` | `exception instanceof Error` → `true`                     | b     | A thrown non-`Error` value (e.g. a string) is logged as "Non-error thrown: …" — no test throws a non-`Error`.                                                                                      |
| 51  | NoCoverage | `api-exception.filter.ts:59` | non-`Error` log block → `{}`                              | b     | Same gap as 47: the non-`Error` branch is never reached.                                                                                                                                           |
| 53  | NoCoverage | `api-exception.filter.ts:60` | non-`Error` log message → empty                           | b     | Same gap as 47.                                                                                                                                                                                    |
| 72  | Survived   | `request-body-error.ts:50`   | whole `isDecompressionError` condition → `true`           | b     | An error that is not from body-parser is passed to `next()` (reaches the exception filter) — no test sends such an error through the middleware, so every object error is treated as a body error. |
| 74  | Survived   | `request-body-error.ts:50`   | `a && b && c` → `(a && b) \|\| c`                         | a     | `c` (`/^(Z_\|ERR__ERROR_)/.test(code)`) is false whenever `a && b` is false: a missing or non-string `code` stringifies to something that does not start with `Z_` or `ERR__ERROR_`.               |
| 75  | Survived   | `request-body-error.ts:50`   | `'code' in error && typeof code === 'string'` → `true`    | a     | Same reason as 74: without the guards the regex test still returns false for every missing or non-string `code`.                                                                                   |
| 76  | Survived   | `request-body-error.ts:50`   | `'code' in error && …` → `'code' in error \|\| …`         | a     | Same reason as 74.                                                                                                                                                                                 |
| 78  | Survived   | `request-body-error.ts:51`   | `typeof code === 'string'` → `true`                       | a     | Same reason as 74 (the guard exists for TypeScript narrowing).                                                                                                                                     |
| 83  | Survived   | `request-body-error.ts:57`   | `typeof error !== 'object' \|\| error === null` → `false` | b     | A non-object error value (`null`, a string) is passed to `next()` instead of crashing on `'type' in error` — untested.                                                                             |
| 84  | Survived   | `request-body-error.ts:57`   | `\|\|` → `&&`                                             | b     | Same gap as 83.                                                                                                                                                                                    |
| 85  | Survived   | `request-body-error.ts:57`   | `typeof error !== 'object'` → `false`                     | b     | Same gap as 83 (a string error).                                                                                                                                                                   |
| 88  | Survived   | `request-body-error.ts:57`   | `error === null` → `false`                                | b     | Same gap as 83 (a `null` error).                                                                                                                                                                   |
| 90  | NoCoverage | `request-body-error.ts:57`   | `return false` → `return true`                            | b     | Same gap as 83: the non-object branch is never reached.                                                                                                                                            |
| 91  | Survived   | `request-body-error.ts:59`   | `isBodyParserError` result → `true`                       | b     | Same gap as 72: non-body-parser errors forwarded to `next()`.                                                                                                                                      |
| 95  | Survived   | `request-body-error.ts:59`   | `'type' in error && set.has(type)` → `\|\|`               | b     | A body-parser error with a server-side type (`stream.encoding.set`, `stream.not.readable`) is left to the filter as a 500, not answered as a 400 — untested.                                       |
| 105 | Survived   | `request-body-error.ts:89`   | `!isBodyParserError(error)` → `false`                     | b     | Same gap as 72.                                                                                                                                                                                    |
| 106 | NoCoverage | `request-body-error.ts:89`   | `next(error); return;` block → `{}`                       | b     | Same gap as 72: the forwarding branch is never reached.                                                                                                                                            |
| 107 | NoCoverage | `request-body-error.ts:90`   | `next(error)` → removed                                   | b     | Same gap as 72.                                                                                                                                                                                    |
| 109 | Survived   | `request-body-error.ts:95`   | warn log message → empty                                  | b     | A rejected body is logged at warn level with method, path, status and message — the log is not asserted.                                                                                           |
| 122 | Survived   | `zod-validation.pipe.ts:25`  | `[...path, key]` → `[]`                                   | b     | An unknown body field is reported with its key as the detail `path` — tests assert the message "Unknown field" but not the path.                                                                   |
| 118 | Survived   | `zod-validation.pipe.ts:24`  | `issue.code === 'unrecognized_keys'` → `false`            | b     | Same gap as 122, plus one detail per unknown key (two extra fields → two details) is untested.                                                                                                     |
| 120 | Survived   | `zod-validation.pipe.ts:24`  | `'unrecognized_keys'` → `""`                              | b     | Same gap as 118.                                                                                                                                                                                   |
| 161 | Survived   | `env.schema.ts:41`           | `path.join('.')` → `join('')`                             | a     | Every env variable is a top-level key, so issue paths have one segment and the separator never appears.                                                                                            |
| 162 | Survived   | `env.schema.ts:42`           | problems `join('; ')` → `join('')`                        | b     | With several invalid variables, the problems are separated by `; ` — tests check each variable name with a regex, not the separator.                                                               |
| 182 | Survived   | `products.repository.ts:24`  | `Duplicate product id ${id}` → empty                      | b     | The duplicate-id startup error names the id — tests use `toThrow()` without a message.                                                                                                             |
| 217 | Survived   | `wishlist.service.ts:29`     | `!product` → `product`                                    | b     | `list()` warns only for an id whose product is missing — the warning is not asserted.                                                                                                              |
| 218 | Survived   | `wishlist.service.ts:29`     | `!product` → `true`                                       | b     | Same gap as 217 (no warning for valid ids).                                                                                                                                                        |
| 219 | Survived   | `wishlist.service.ts:29`     | `!product` → `false`                                      | b     | Same gap as 217 (a warning for a missing product).                                                                                                                                                 |
| 221 | NoCoverage | `wishlist.service.ts:29`     | warning message → empty                                   | b     | `list()` with a stored id whose product no longer exists is never tested.                                                                                                                          |
| 223 | NoCoverage | `wishlist.service.ts:30`     | `product ?? []` → `product ?? ["Stryker was here"]`       | b     | Same gap as 221: such an id is skipped, not returned.                                                                                                                                              |

**Summary:** 5 equivalent (backend 74, 75, 76, 78, 161), 30 real gaps (shared 3, backend 27). The backend gaps group into eight behaviours: 5xx/500 `HttpException` handling; non-`Error` throws; forwarding non-body-parser and non-object errors to `next()`; server-side body-parser error types; unknown-field detail paths; env problem separator; startup and invariant log/error messages; the wishlist invariant branch for a vanished product.

## Closing the gaps

Prompt: `### Step 05 — Close mutation gaps`. The `test-writer` added tests for every class (b) mutant above. All new tests pass against the current code, and no production code changed (see `decisions.md`).

### Tests added per mutant group

| Mutants (initial ids)              | Behaviour                                                                                                 | Test file                                                  |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| shared 34, 35                      | image schemes `git+https:`, `xhttp:`, `https2:`, `httpx:` rejected                                        | `packages/shared/src/product.test.ts`                      |
| shared 46                          | non-object input → exactly `Must be a JSON object`; extra key keeps `Unknown field`                       | `packages/shared/src/wishlist.test.ts`                     |
| backend 33, 34                     | `HttpException` 503 and exactly 500 → 500 `INTERNAL_ERROR`, logged; 4xx not logged                        | `apps/backend/src/common/api-exception.filter.e2e.spec.ts` |
| backend 47, 51, 53                 | thrown string → 500, logged as exactly `Non-error thrown: <value>`                                        | `apps/backend/src/common/api-exception.filter.e2e.spec.ts` |
| backend 72, 83–85, 90, 91, 105–107 | plain `Error`, typeless error object and thrown string reach the filter as 500, not 400                   | `apps/backend/src/common/request-body.e2e.spec.ts`         |
| backend 95                         | body-parser types `stream.encoding.set`, `stream.not.readable` → 500                                      | `apps/backend/src/common/request-body.e2e.spec.ts`         |
| backend 109                        | warn log is exactly `POST /api/wishlist: 413 Request body is too large`                                   | `apps/backend/src/common/request-body.e2e.spec.ts`         |
| backend 118, 120, 122              | unknown field detail `path` is its key; two unknown keys → two details                                    | `apps/backend/src/common/zod-validation.pipe.spec.ts`      |
| backend 162                        | env problems joined with `; ` (exact message)                                                             | `apps/backend/src/config/env.schema.spec.ts`               |
| backend 182                        | exact `Duplicate product id 1`                                                                            | `apps/backend/src/products/products.repository.spec.ts`    |
| backend 217–219, 221, 223          | `list()` skips a vanished product id, warns `Wishlist holds unknown product id 999`; no warning otherwise | `apps/backend/src/wishlist/wishlist.service.spec.ts`       |

The request-body tests inject an error ahead of the body parser through a new optional `beforeSetup` hook in `apps/backend/src/test-utils/create-test-app.ts` (default behaviour unchanged), so the real middleware is exercised over HTTP without cast `Request`/`Response` mocks.

### Results after closing the gaps

Both packages were rerun with `stryker run --force` (see `decisions.md`: the incremental run had reused stale results), then `pnpm mutation` (incremental) confirmed the new thresholds.

| Package | Mutants | Killed | Timeout | Survived | No coverage | Score            | `break`  |
| ------- | ------- | ------ | ------- | -------- | ----------- | ---------------- | -------- |
| shared  | 58      | 58     | 0       | 0        | 0           | 94.83% → 100.00% | 90 → 100 |
| backend | 227     | 181    | 41      | 5        | 0           | 85.90% → 97.80%  | 85 → 95  |

Full forced runs: shared 19 s, backend 2 min 51 s.

### Remaining survivors

All are class (a), as classified above: backend 74, 75, 76, 78 (`request-body-error.ts:50–51`, the `code` guards) and 161 (`env.schema.ts:41`, path separator).

**Mutant 88** (`request-body-error.ts:57`, `error === null` → `false`) was reported as Timeout in the forced run and as Survived in the incremental run. It is equivalent in practice: Express treats `next(null)` as "no error" and never calls an error middleware with `null`, so no HTTP test can reach that branch with `null`. The Timeout is a load artefact (load average about 40), not a kill. The test that sends `next(null)` was retitled to say what it checks: the request continues to its route. No direct unit test with cast `Request`/`Response` mocks was added.

## Checks (repo root)

After closing the gaps:

| Check                         | Result                                                             |
| ----------------------------- | ------------------------------------------------------------------ |
| `pnpm mutation` (incremental) | Pass: shared 100.00 ≥ 100, backend 97.80 ≥ 95 (all results reused) |
| `pnpm format:check`           | Pass                                                               |
| `pnpm lint`                   | Pass, no warnings                                                  |
| `pnpm typecheck`              | Pass                                                               |
| `pnpm test`                   | Pass: 480 tests (shared 159, backend 173, frontend 148)            |
| `pnpm build`                  | Pass, no warnings                                                  |

Initial run:

| Check               | Result                                                                            |
| ------------------- | --------------------------------------------------------------------------------- |
| `pnpm format:check` | Pass                                                                              |
| `pnpm lint`         | Pass, no warnings                                                                 |
| `pnpm typecheck`    | Pass                                                                              |
| `pnpm test`         | Pass on rerun: 451 tests (shared 150, backend 153, frontend 148). See note below. |
| `pnpm build`        | Pass, no warnings                                                                 |

Note on `pnpm test`: the first run had two backend HTTP tests time out at 5 s (`request-body.e2e.spec.ts` 413 body, `cors-origin.e2e.spec.ts` AC-14) while the machine's load average was about 135 from unrelated processes (no Stryker or vitest process of this step was running). The immediate rerun, under similar load, passed all 451. No code in this step touches those tests or the code they cover. The same load was present during the backend mutation run; Stryker measures its timeouts against its own dry run under that load, but a timeout status is the one most sensitive to it (see `decisions.md`).

`pnpm install` reports one peer warning, `eslint-plugin-react-hooks` 7.0.1 vs eslint 10, which predates this step. Stryker prints a Browserslist "caniuse-lite is 7 months old" notice from its own Babel dependency; it does not affect results.

## Threshold adjustment

Prompt: `### Step 05 — Threshold adjustment`. Shared `thresholds.break` lowered from 100 to 95 (reason in `decisions.md`); README updated. Step 05 closed.

| Check                         | Result                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------------ |
| `pnpm mutation` (incremental) | Pass, exit 0, about 33 s: shared 100.00 ≥ 95 (58/58 reused), backend 97.80 ≥ 95 (227/227 reused) |
| `pnpm format:check`           | Pass                                                                                             |

## Deviations from plan

- The temp directory stays at Stryker's default `.stryker-tmp` instead of under `reports/`: Stryker's tsconfig `extends` rewrite only works at that depth (see `decisions.md`). Reports and the incremental file are under `reports/` as required.
- An explicit `plugins` entry was needed for pnpm (see `decisions.md`).
- No `*.d.ts` exclusion: there are no type-only files, and the empty pattern produced a Stryker warning (see `decisions.md`).
