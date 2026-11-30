# Audit — step 02-backend

Date: 2026-11-30

Scope: the uncommitted diff against HEAD (b772e16, tests committed before implementation), including untracked files. Auditors: `security-auditor`, `quality-auditor`, `architecture-auditor`, run in parallel, read-only.

## Merged findings

Duplicates are combined. The severity shown is the highest any auditor gave.

| Severity | Axis | File:line | Issue | Suggested fix |
| --- | --- | --- | --- | --- |
| major | Security, Quality, Architecture | apps/backend/src/app.setup.ts:22-34 (with apps/backend/src/common/api-exception.filter.ts:27-39; .claude/specs/02-backend/debt.md:5) | Only body-parser's `entity.parse.failed` is mapped to 400. Other body-parser client errors reach the filter as plain errors and return **500 `INTERNAL_ERROR`**, logged at ERROR level with a full stack. Reproduced: a body over 100 kB (should be 413), an unsupported charset or `Content-Encoding` (415), and a corrupt gzip body (400). Any client can trigger these and flood the error log. `debt.md` also describes the oversized-body behaviour wrongly: it says Express's default handler responds. | In `respondToMalformedJson` (or the filter), handle http-errors with `expose === true` and a numeric 4xx `status`: answer with that status in the `ApiError` shape (`VALIDATION_ERROR`) and a fixed message per status, e.g. "Request body is too large" or "Unsupported request body encoding". Never echo `err.message`, and log at warn or debug without a stack. Correct the `debt.md` entry. Add e2e tests (for example, a body over 100 kB) when the tests phase is reopened. |
| minor | Security | apps/backend/src/common/api-exception.filter.ts:50-57 | Any 4xx `HttpException` other than 400 or 404 sends `exception.message` to the client verbatim, labelled `VALIDATION_ERROR`. Nothing leaks today, but a future exception's message would. The code is misleading for 401/403/405/413. | Use a fixed message per status (or a generic one) instead of `exception.message`. Choose codes more carefully, or add codes to the shared `ErrorCode` later. |
| minor | Quality, Architecture | apps/backend/src/common/api-exception.filter.ts:43-49 | Every 404 `HttpException` becomes `NOT_FOUND` "Route not found", including a `NotFoundException` that a future handler throws for a missing resource. | Use "Route not found" only for the router 404, otherwise a generic "Not found". Alternatively, keep `AppException` for domain 404s and record the limitation in `debt.md`. |
| minor | Quality, Architecture | apps/backend/src/wishlist/wishlist.service.ts:25 | `list()` silently drops wishlist ids that have no product. It cannot happen with static data, but CLAUDE.md forbids silent failure. | Log a warning through `Logger` when an id does not resolve (or throw), and document the invariant. |
| minor | Quality | apps/backend/src/app.setup.ts:9-15 | Valid JSON that is not an object or array (`null`, `"x"`, `3`) is rejected by body-parser's strict mode and reported as "Request body is not valid JSON", which is false. | Use `{ strict: false }` so the zod schema answers "Must be a JSON object", or use a neutral message. |
| minor | Quality | apps/backend/src/main.ts:10 | The comment about `abortOnError: false` is inaccurate. `ConfigModule` validation fails during `AppModule` import, so Nest's `ExceptionHandler` logs the error and then `Bootstrap` logs it a second time. | Reword or remove the comment. The duplicate log is acceptable. |
| minor | Architecture, Quality | packages/shared/src/product.ts:16-24, packages/shared/src/catalog.ts:14, packages/shared/src/wishlist.ts:11 | Some client-facing messages are inline literals ("Must be text", "Must not be empty", "Must be a number", "Must not be negative", "Must be a single text value", "Must be a JSON object"). This contradicts the `ValidationMessage` "one place for the texts" decision. | Move every client-facing message into `ValidationMessage`. |
| minor | Architecture | .claude/specs/02-backend/progress.md (AC-15) | The per-endpoint curl examples and real responses that AC-15 requires exist only in the transient implement report, not in the step files, so AC-15 is only partly verifiable. | Add the curl evidence to `progress.md`. |
| nit | Security | apps/backend/src/app.setup.ts:36-49 | Responses carry `X-Powered-By: Express`. | `app.disable('x-powered-by')` in `configureApp`, or record it in `debt.md`. |
| nit | Security | apps/backend/tsconfig.build.json:3 | `src/test-utils/**` is compiled into `dist`, so test-only code ships in the production build. | Exclude `src/test-utils/**` in `tsconfig.build.json`. |
| nit | Architecture, Quality | apps/backend/src/config/env.schema.ts:13-16,21 | The port message is repeated four times, and 'Must be an http or https URL' copies `ValidationMessage.imageUrl`. | Extract a local constant (e.g. `PORT_MESSAGE`). |
| nit | Architecture | apps/backend/src/config/env.schema.ts:3-4 vs packages/shared/src/catalog.ts:5-6 | `blankToUndefined` exists twice. | Acceptable (the shared one is private and env parsing is backend-only), or export one helper from shared. |
| nit | Quality | apps/backend/src/products/products.service.ts:10 | `search?.trim()` repeats the trim that `ProductQuerySchema` already does. | Keep a single trim in the schema, or add a comment saying it guards direct callers. |
| nit | Quality | apps/backend/src/common/app.exception.ts:19,27,35,43,52 | Status codes are written as magic numbers. | Use `HttpStatus.*`, as the filter does. |
| nit | Quality | apps/backend/src/products/products.repository.ts:11-17 | The stored product objects are handed out, so a caller could mutate the catalog. | Freeze the products at construction, or return `readonly Product[]`. |
| nit | Quality | apps/backend/src/common/api-exception.filter.ts:19-23 | There is no `response.headersSent` guard before the error is written. | Return early (after logging) if headers have already been sent. |
| nit | Architecture | apps/backend/src/wishlist/wishlist.repository.ts:5-12 | The repository interface is synchronous (as planned), so a persistent store would mean changing both the interface and the service signatures. | No change now. Consider listing it in `debt.md`. |

## Verdict

Ready to commit: **no**. There is one major finding: body-parser client errors return 500 `INTERNAL_ERROR`.

---

## Security auditor report

Security audit for step 02-backend (the uncommitted implementation diff, checked against .claude/specs/02-backend/plan.md and CLAUDE.md)

I read every changed and untracked file. I also ran the existing build (apps/backend/dist, which is up to date with the sources) on port 3999 and probed it with curl, then stopped it. No repository files or git state were changed. The only files I wrote are probe artefacts in the scratchpad.

### Findings

| Severity | File:line | Issue | Suggested fix |
|---|---|---|---|
| major | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/app.setup.ts:22-34 (together with /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/common/api-exception.filter.ts:27-39) | Only body-parser's `entity.parse.failed` error is turned into a 400. Every other body-parser client error goes through `next(error)`, reaches the filter as a plain `Error` and becomes a **500 INTERNAL_ERROR**, with a full stack logged at ERROR level. I confirmed four cases at runtime: a body over 100 kB (`request entity too large`, should be 413), `Content-Type: application/json; charset=foo` (should be 415), `Content-Encoding: xyz` (should be 415), and a corrupt gzip body (`incorrect header check`, should be 400). This breaks checklist item 7 ("oversized or unexpected payloads produce a validation error, not a crash"). It also means any anonymous client can fill the error log with stack traces just by sending large bodies. The 500 response body itself is generic, so nothing leaks to the client. | In `respondToMalformedJson`, or in the filter, recognise http-errors objects: numeric `status`/`statusCode` from 400 to 499 and `expose === true`. Map them to fixed messages, for example 413 → `VALIDATION_ERROR` "Request body is too large" and 415 → "Unsupported request body encoding". Never echo `err.message`. Log them at `warn` or `debug` without a stack. Add e2e tests when the tests phase is reopened. |
| minor | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/common/api-exception.filter.ts:50-57 | Any 4xx `HttpException` other than 400 or 404 sends `exception.message` to the client verbatim, and labels it `VALIDATION_ERROR`. Today only framework exceptions reach this path ("Forbidden" and similar), so nothing leaks yet. But a future `throw new ConflictException(someInternalDetail)` or a third-party guard message would go straight to the client. The "closest code" mapping is also misleading for 401, 403, 405 and 413. | Use a fixed message per status (or a generic one, e.g. "Request could not be processed") instead of `exception.message`. Pick codes more carefully, or add codes to the shared `ErrorCode` in a later step. |
| nit | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/app.setup.ts:36-49 | Responses carry `X-Powered-By: Express`, which fingerprints the framework (confirmed on `GET /api/store-name`). | Add `app.disable('x-powered-by')` in `configureApp`. Helmet is not in the spec, so record it in debt.md if not done now. |
| nit | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/tsconfig.build.json:3 | `src/test-utils/**` (the test app factory and `RecordingLogger`) is compiled into `dist/test-utils`, so test-only code ships in the production build. | Exclude `src/test-utils/**` in tsconfig.build.json. |

No blockers.

### Summary

The two security-relevant changes are sound: one origin, exact-match CORS without credentials, and generic 500s with details only in the server log. Every client input goes through the shared zod schemas. The one major gap is that body-parser errors other than malformed JSON (oversized body, bad charset, unknown or corrupt encoding) come back as 500 INTERNAL_ERROR and log a full stack each time. These are client errors and should be 4xx `VALIDATION_ERROR` responses. Fix that before the step is closed; the rest are hardening items.

### Checked and fine

- **Input validation at the boundary.**
  - Query: `ZodValidationPipe(ProductQuerySchema)`. Repeated `search` gives 400 "Must be a single text value". Bracket keys like `type[a]` are inert under Express 5's simple query parser and are dropped by the schema.
  - Body: `AddToWishlistSchema` is strict. I tested `__proto__` and `constructor` keys (rejected as "Unknown field"), `1e400`, null, strings, arrays, text/plain and urlencoded bodies; all give 400.
  - Path param: `ProductIdParamSchema` with root path `productId`. A bad URI escape gives a generic 400.
  - Environment: `validateEnv` with `EnvSchema`. Its error text names the variables but not their values.
  - Product data file: `ProductListSchema.parse` plus a duplicate-id check at construction.
- **Error responses:** the 500 body is always the generic message. Stacks and messages go only to `Logger` (`api-exception.filter.ts:60-66`, and `main.ts` bootstrap catch). Responses never include a raw zod message, regex source or library name. The malformed JSON response is a fixed message.
- **CORS:** `origin: [new URL(CORS_ORIGIN).origin]`, no `credentials`, methods GET/POST/DELETE. A foreign origin gets no `Access-Control-Allow-Origin` on either the simple request or the preflight. The allowed origin is echoed back correctly. The old `credentials: true` was removed.
- **Secrets and env:**
  - `apps/backend/.env.example` holds only the defaults (PORT, CORS_ORIGIN, NODE_ENV).
  - `.env` and `.env.*` are gitignored, with `!.env.example` re-included.
  - No `process.env` reads anywhere in `apps/backend/src` or `packages/shared/src`; ConfigModule is the only reader.
- **New dependency `@nestjs/config@12.1.1`:** listed in the spec. The lockfile resolves it from the default npm registry (no custom `.npmrc`, no tarball URLs), and its integrity hash matches `npm view`. Its repository is github.com/nestjs/config. It has no install, preinstall, postinstall or prepare scripts, and neither do its transitive dependencies (dotenv 17.4.2 and 18.0.3, dotenv-expand 13.0.0, es-toolkit 1.53.1, @standard-schema/spec). None of the names look like typosquats.
- **Request handling:** unknown routes and methods give 404 `NOT_FOUND`. Wishlist growth is bounded by the catalog, since an id must exist to be added. DELETE returns 204 with an empty body.
- **Frontend and CI:** this step changes no frontend code or workflow files.
- **Shared package:** `validation-messages.ts` and the schema message changes contain only static, user-facing text, with no interpolation of user input.

---

## Quality auditor report

### Checks (run from the repo root)
- `pnpm format:check`: pass ("All matched files use Prettier code style!")
- `pnpm lint`: pass, exit 0, no warnings
- `pnpm typecheck`: pass, exit 0
- `pnpm test`: pass, exit 0. shared 148/148, backend 130/130 (16 files), frontend 2/2. No stderr noise.
- `pnpm build`: pass, exit 0, no warnings in the build log. Building left no new files in `git status`.

**Test integrity: clean.**
- `git diff HEAD --stat` over the spec, test, test-utils, setup and test-ids paths is empty.
- vitest, tsconfig and eslint configs are unchanged.
- There is no `.skip`, `.only` or `.todo` anywhere in `apps/*/src` or `packages/shared/src`.

**Runtime checks.** I ran `node dist/main.js` and called it with curl.
- Every response for AC-2 to AC-14 matches the spec.
- Invalid ids return 400 with path `productId`: `1e20` in the body, and `99999999999999999999`, `-1` and `%20` in the path.
- Several extra fields give one detail per key (`a`, `b`). A `__proto__` key is rejected as `Unknown field`.
- A preflight from `http://localhost:5173` is allowed. A foreign origin gets no `Access-Control-Allow-Origin` header.
- Starting with `PORT=abc` exits with code 1 and the message names `PORT`.

### Findings

| Severity | File:line | Issue | Suggested fix |
|---|---|---|---|
| major | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/app.setup.ts:22-34 (with api-exception.filter.ts:27-38) | Body-parser client errors other than `entity.parse.failed` are passed on and reach the filter as plain errors, not `HttpException`s. The client gets **500 `INTERNAL_ERROR`**, and the server logs an error with a full stack. I reproduced this three ways: a JSON body over 100 kB (`PayloadTooLargeError`, should be 413), `Content-Encoding: bogus` (415), and `charset=latin9` (415). Any client can trigger these, so this breaks the contract's meaning of "unexpected failure" and lets anyone flood the error log. | In `respondToMalformedJson`, also handle body-parser errors that carry `expose === true` and a numeric `status` below 500. Answer with that status in the `ApiError` shape (`VALIDATION_ERROR`, a fixed message such as "Request body is too large" or "Unsupported request body encoding") and do not log them at error level. Add a test for a body over 100 kB. |
| minor | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/app.setup.ts:9-15 | Bodies that are valid JSON but not an object or array (`null`, `"x"`, `3`) are rejected by body-parser's strict mode with `entity.parse.failed`. The client is told "Request body is not valid JSON", which is false. A JSON array is correctly told "Must be a JSON object". | Pass `{ strict: false }` to the JSON parser so the zod schema rejects these with "Must be a JSON object". Or use a neutral message such as "Request body must be a JSON object". |
| minor | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/common/api-exception.filter.ts:43-49 | Every 404 `HttpException` becomes `NOT_FOUND` "Route not found". That includes a `NotFoundException` that a future handler throws on purpose for a missing resource, which would then report a misleading message. | Use "Route not found" only for Nest's router 404 (for example, the exception's message starts with `Cannot `). Otherwise keep a generic "Not found". Or record the limitation in `debt.md`. |
| minor | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/wishlist/wishlist.service.ts:25 | `findById(id) ?? []` silently drops wishlist ids that have no product. With today's static catalog this cannot happen, but it is silent failure, which CLAUDE.md forbids. | Log a warning through `Logger` when an id has no product, or throw. Either way, document the invariant. |
| minor | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/main.ts:10 | The comment "abortOnError: false lets an invalid configuration reach the catch below" is inaccurate. `ConfigModule.forRoot` validation runs while `AppModule` is being imported, so Nest's `ExceptionHandler` logs the failure first and then `Bootstrap` logs "Backend failed to start" again. The failure is logged twice and the comment misleads readers. | Reword the comment to say what `abortOnError: false` actually achieves, or drop it. Accepting the duplicate log is fine. |
| nit | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/products/products.service.ts:10 | `search?.trim()` repeats the trim that `ProductQuerySchema` already does, and no test relies on the service trimming. | Keep one trim, in the schema, or comment that the service guards against direct callers. |
| nit | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/packages/shared/src/product.ts:16-22, catalog.ts:14, wishlist.ts:11 | Some client-facing texts are inline literals rather than entries in `ValidationMessage`: "Must be text", "Must not be empty", "Must be a number", "Must not be negative", "Must be a single text value", "Must be a JSON object". That weakens the "one place for the texts" decision. | Move them into `ValidationMessage`. |
| nit | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/config/env.schema.ts:13-16 | The same message string is repeated four times. | Extract a `PORT_MESSAGE` constant. |
| nit | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/common/app.exception.ts:19,27,35,43,52 | Status codes are magic numbers (404/409/400). | Use `HttpStatus.*` from `@nestjs/common`, as the filter already does. |
| nit | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/products/products.repository.ts:11-17 | `findAll` copies the array, but both methods hand out the stored product objects, so a caller could change the catalog by mutating a result. | Freeze the parsed products at construction time, or return `readonly Product[]`. |
| nit | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/common/api-exception.filter.ts:19-23 | There is no `response.headersSent` guard before writing the error. | Return early (after logging) if headers have already been sent. |

The rest of the checklist found nothing:
- **Types:** no `any`, `@ts-ignore`, `as unknown as` or `!`.
- **Errors:** no empty `catch` and no `console.log`.
- **Environment:** `process.env` is not read anywhere in the backend sources.
- **Dependency:** `@nestjs/config` is listed in the spec.
- **Not applicable:** MUI and accessibility, since this step has no frontend code.

### Summary
All five checks pass with no warnings, and the test files and test config have not changed since b772e16. The implementation meets AC-1 to AC-14 and is clean, typed and small. There is one major issue: oversized or unsupported request bodies get 500 `INTERNAL_ERROR` with an error-level stack trace, where they should get a 4xx in the `ApiError` shape. The rest are minor wording and robustness issues plus a few style nits.

---

## Architecture auditor report

I checked this against `.claude/specs/02-backend/plan.md`, the contract table in `CLAUDE.md` and the uncommitted diff, including every untracked file. All five checks pass from the repo root: `format:check`, `lint`, `typecheck`, `test` (shared 148 tests, backend 130 in 16 files, frontend 2) and `build`. I also started the built backend on port 3999, sent it some edge-case requests with curl, then stopped it. I changed no files and no git state; my only writes were a log and a payload file in the session scratchpad.

### Acceptance criteria

| AC | Status | Verified by |
|---|---|---|
| AC-1 | Met | Env schema tests pass. `apps/backend/src/config/env.schema.ts` puts the variable name in the error through `issue.path` ("PORT: …"). |
| AC-2 | Met | Products e2e tests pass. `ProductsRepository.findAll` keeps the data order. |
| AC-3 | Met | e2e tests pass. A blank `type` is preprocessed to unset. I also sent `?type=Books&type=Books` and got 400 with path `type`. |
| AC-4 | Met | e2e and service tests pass. Search is trimmed and lower-cased (`products.service.ts:10`). |
| AC-5 | Met | Wishlist e2e tests pass. A `Set` keeps insertion order. |
| AC-6 | Met | e2e test; 201 is the Nest default for `@Post`. |
| AC-7 | Met | e2e tests pass. Malformed JSON is handled by middleware in `app.setup.ts:22-34`; the other cases by `ZodValidationPipe` and the shared schemas. |
| AC-8 | Met | e2e and service tests. `wishlist.service.ts:28-34` checks "not found" before "duplicate". |
| AC-9 | Met | e2e tests. `@HttpCode(204)`; the param pipe has root path `productId`. |
| AC-10 | Met | Filter and e2e tests. The 500 body is generic; the error and stack are logged. |
| AC-11 | Met | Shared schema tests pass (148). |
| AC-12 | Met | Repository tests. Schema parse, then `assertUniqueIds`. |
| AC-13 | Met | e2e test; the controller is unchanged. |
| AC-14 | Met | CORS e2e test. The origin is passed as a one-item array (`app.setup.ts:42`). |
| AC-15 | Partial | All five checks are green. `progress.md` says the curl responses are "in the implement report", but none are stored in the step files, so I could not verify the "curl example and real response for each endpoint" part from the repository. |

### Findings

| Severity | File:line | Issue | Suggested fix |
|---|---|---|---|
| minor | `.claude/specs/02-backend/debt.md:5` and `apps/backend/src/app.setup.ts:28-31` | The debt entry is wrong about what happens. It says an oversized body (`entity.too.large`) reaches Express's default handler. Nest's error handler actually catches it and `ApiExceptionFilter` turns it into **500 INTERNAL_ERROR**, logged at ERROR level. I reproduced this: a ~200 KB JSON body returned `{"statusCode":500,"code":"INTERNAL_ERROR",…}` and the log shows `PayloadTooLargeError`. An error the client caused gets a 5xx and creates error-log noise; unsupported charsets (415) go the same way. | Either correct the debt entry to describe the real behaviour (500 plus an error log), or map body-parser errors in `respondToMalformedJson` (any error with a `type` and a 4xx `status`) to their own status in the `ApiError` shape, using the closest code. |
| minor | `packages/shared/src/product.ts:17,20,24`, `packages/shared/src/catalog.ts:14`, `packages/shared/src/wishlist.ts:11` | Some user-facing messages are inline literals ('Must be text', 'Must not be empty', 'Must be a number', 'Must not be negative', 'Must be a single text value', 'Must be a JSON object'). Others live in `ValidationMessage`, which `decisions.md` calls "one place for the texts". This contradicts that decision. | Move all client-facing messages into `ValidationMessage`. |
| minor | `.claude/specs/02-backend/progress.md` (Check results, AC-15) | The per-endpoint curl examples and responses that AC-15 requires are only in the transient implement report, not in the step files. | Add them to `progress.md`, or record that they live in the report. |
| nit | `apps/backend/src/config/env.schema.ts:3-4` vs `packages/shared/src/catalog.ts:5-6` | `blankToUndefined` exists twice. | Accept it: the shared one is private and env parsing is backend-only. Otherwise export one helper from shared. |
| nit | `apps/backend/src/config/env.schema.ts:13-16,21` | 'Must be an integer from 1 to 65535' is repeated four times. 'Must be an http or https URL' copies `ValidationMessage.imageUrl`. | Use a local constant for the port message. |
| nit | `apps/backend/src/common/api-exception.filter.ts:43-48` | Every 404 `HttpException` becomes "Route not found", including a `NotFoundException` thrown from a handler in the future. Nothing throws one today. | Either document this or keep using `AppException` for domain 404s, which is already the pattern. |
| nit | `apps/backend/src/wishlist/wishlist.service.ts:25` | `list()` silently drops ids whose product no longer exists. That is unreachable with static data, but it goes against "errors never fail silently" once the catalogue becomes mutable. | Add a comment, or log a warning when an id does not resolve. |
| nit | `apps/backend/src/wishlist/wishlist.repository.ts:5-12` | The repository interface is synchronous (as the plan specifies), so moving to a persistent store will require changing both the interface and the service signatures. | No change now. Consider listing it in `debt.md` as a known cost of swapping the repository. |

### Contract, structure, dependencies and step files

- **Contract:** routes, status codes and the `ApiError` shape match `CLAUDE.md`. Controllers return the shared response types, and error codes come from `ErrorCode` in shared. No contract types are redeclared.
- **Structure:** config is in `src/config` and is the only place that reads the environment; there are no `process.env` reads, `console.*`, `any`, `as unknown as` or `@ts-ignore` in production code. Controllers are thin, logic sits in services and data access is behind repositories. The wishlist repository sits behind the `WISHLIST_REPOSITORY` token. `ProductsModule` exports only `ProductsService`.
- **Dependencies:** `packages/shared` imports only zod. The only new dependency is `@nestjs/config`, which the plan lists.
- **Scope:** nothing out of scope was added. `malformedJson` and `toApiError` are small additions beyond the plan's list of factories; they are recorded in `progress.md`.
- **Step files:** the three deviations (unknown-key path, blank env value treated as unset, malformed-JSON middleware instead of the filter) are recorded in both `decisions.md` and `progress.md` with reasons. `decisions.md` is current apart from the inaccurate debt entry above.

### Summary

Every acceptance criterion is met except AC-15, which is partial only because the curl evidence isn't stored in the step files. The contract, module boundaries and dependency direction are clean, and all five checks are green. There are no blocker or major findings. The most important minor one is that oversized or unsupported request bodies return a logged 500 instead of a 4xx, and `debt.md` describes that behaviour wrongly.

Files referenced:
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/app.setup.ts
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/common/api-exception.filter.ts
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/config/env.schema.ts
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/wishlist/wishlist.service.ts
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/wishlist/wishlist.repository.ts
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/packages/shared/src/product.ts
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/packages/shared/src/catalog.ts
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/packages/shared/src/wishlist.ts
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/.claude/specs/02-backend/debt.md
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/.claude/specs/02-backend/progress.md

## Re-audit after fixes

Date: 2026-11-30. Scope: the uncommitted audit-fix diff (AC-16 to AC-20 and non-behavioural fixes 1–9). Auditors: security-auditor and quality-auditor, in parallel.

### Merged findings

| Severity | Axis | File:line | Issue | Suggested fix |
| -------- | ---- | --------- | ----- | ------------- |
| blocker | quality (test) | apps/backend/src/common/request-body.e2e.spec.ts:89-93 | `pnpm test` is red: 150/151 backend. The gzip-bomb test sends a Buffer with `Content-Type: application/json`, so superagent JSON-serialises it (`{"type":"Buffer",...}`) and the server answers 400 `Request body could not be read`, which is correct for that input. Production returns 413 for a real gzip bomb (checked with curl by the implementer and both auditors). | Reopen the tests phase: send the raw bytes, e.g. `.serialize((body) => body)` or a raw `http.request`. No production change. |
| major | security | apps/backend/src/main.ts:15-17, apps/backend/src/app.setup.ts:19-20 | Nest's default urlencoded parser is still registered (in `init()`, after `respondToBodyError`). A 200 kB or bad-charset `application/x-www-form-urlencoded` body returns 500 `INTERNAL_ERROR` with an ERROR-level stack. AC-16 is not met for non-JSON bodies. | `bodyParser: false` in `NestFactory.create` and in `src/test-utils/create-test-app.ts` (test-utils change needs the tests phase reopened), or register `useBodyParser('urlencoded')` before `respondToBodyError`. Add an e2e case. |
| minor | quality | apps/backend/src/common/api-exception.filter.ts:19 | `headersSent` early return comes before logging, so an unexpected error after headers were sent is never logged. | Log unexpected errors first, then return when `headersSent`. |
| minor | quality | apps/backend/src/main.ts:12-14, .claude/specs/02-backend/progress.md | Fix 2 not done: an invalid config is still logged twice with stacks (`[ExceptionHandler]` and `[Bootstrap]`). The new comment says "logs them once", and `progress.md` reports the fix as done. | Log once and make the comment and `progress.md` match. |
| nit | quality | apps/backend/src/config/env.schema.ts:13-16,21 | Fix 5 was read as a logger-context constant; the port validation message is still repeated, and the URL message duplicates `ValidationMessage.imageUrl`. | Add one port-message constant and reuse `ValidationMessage.imageUrl`, or record the reading in `decisions.md`. |
| nit | quality | apps/backend/nest-cli.json | No `deleteOutDir`, so a stale `dist/test-utils` would survive `pnpm build`. AC-20 currently relies on a manual `rm -rf`. | Set `"deleteOutDir": true`. |
| nit | security, quality | apps/backend/src/common/request-body-error.ts:27-37 | `isBodyParserError` matches any 4xx `status` error reaching the middleware, not only body-parser errors. | Require a `type` or `expose`, or rename and document the assumption. |
| nit | quality | apps/backend/src/common/request-body-error.ts:70 | The warn log has no method or path. | Log `${method} ${originalUrl} ${status} ${message}`. |

Previous findings: the JSON body-error path, 4xx message exposure, `X-Powered-By`, test-utils in `dist`, the silent wishlist drop, the AC-18 message, inline schema messages, curl evidence, double trim, numeric literals and mutable products are resolved. Still open: urlencoded body errors (major, above), double config logging (minor, above) and the port message (nit, above). Already accepted as debt: the generic 404 message, the duplicated `blankToUndefined` and the synchronous repository.

### Verdict

Ready to commit: **no** — one blocker (failing test, test-side defect) and one major (urlencoded parser errors give 500).

### Security auditor report (re-audit)

Security re-audit: step 02-backend (uncommitted audit-fix diff)

I read the full diff, the new file `apps/backend/src/common/request-body-error.ts`, plan.md (amendments AC-16 to AC-20 and fixes 1-9) and the previous audit.md. I also started the current `dist` build (it is newer than the sources) on port 3998 and sent it requests with curl, then stopped it. No repo files or git state were changed; probe files are in the session scratchpad only.

#### Findings

| Severity | File:line | Issue | Suggested fix |
|---|---|---|---|
| major | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/main.ts:15-17 (and /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/app.setup.ts:19-20) | The previous major finding is only half fixed. `NestFactory.create` still uses the default `bodyParser: true`. `useBodyParser('json')` takes over only the JSON parser. Nest adds its own urlencoded parser during `init()`, which runs after `respondToBodyError`, so that handler never sees urlencoded errors. I reproduced this against the running build: **(a)** a 200 kB `application/x-www-form-urlencoded` body to `POST /api/wishlist` gets **500 INTERNAL_ERROR**; **(b)** `Content-Type: application/x-www-form-urlencoded; charset=foo` also gets 500. Both log at ERROR level with a full stack (`PayloadTooLargeError` / `UnsupportedMediaTypeError` from `urlencodedParser`). Any anonymous client can still flood the error log with stack traces and turn client mistakes into 5xx. This breaks AC-16 and checklist item 7 for any non-JSON body. The client-facing body is still generic, so nothing leaks. | The API takes JSON only, so pass `bodyParser: false` to `NestFactory.create` in `main.ts` and to `createNestApplication` in `src/test-utils/create-test-app.ts`. That way the only parser is the JSON one registered before `respondToBodyError`. The alternative is to also call `app.useBodyParser('urlencoded')` before `app.use(respondToBodyError)`. Add an e2e case for an oversized urlencoded body when the tests phase is reopened. |
| nit | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/common/request-body-error.ts:28-37 | `isBodyParserError` matches any error with a 4xx `status` that reaches this middleware, not only body-parser errors. Today only helmet and cors run before it, and neither raises such errors. A middleware added earlier later on would have its 4xx error relabelled "Request body could not be read". Nothing leaks, because every message is fixed. | Optionally also require a `type` string or `expose === true`, or document the assumption next to the check. |

No blockers.

#### Status of previous security findings

| Previous finding | Status |
|---|---|
| major: body-parser client errors other than malformed JSON give 500 plus a stack in the ERROR log | **Partially resolved.** Fixed for JSON: an oversized body gives 413, a bad charset or `Content-Encoding: xyz` gives 415, a corrupt gzip body gives 400, and a gzip body that inflates past the limit gives 413. All are in the `ApiError` shape and logged as a single warn line with no stack. **Still open for urlencoded bodies** (see the major finding above). |
| minor: 4xx `HttpException` sends `exception.message` to the client | **Resolved.** The filter now always uses the fixed `ErrorMessage.requestRejected`. A malformed URI on DELETE returns 400 "Request could not be processed". |
| nit: `X-Powered-By: Express` header | **Resolved.** helmet removes it. `X-Content-Type-Options: nosniff` and the CSP, COOP, CORP and HSTS headers are present on 200, 404 and body-error responses, because helmet is registered first. |
| nit: `src/test-utils` compiled into `dist` | **Resolved.** It is excluded in `tsconfig.build.json`, and `dist` has no `test-utils` folder. |

#### Other checks (no issues)

- **Error exposure:**
  - Every new message comes from fixed `ErrorMessage` constants. `err.message` from body-parser is never echoed.
  - The `respondToBodyError` warn log holds only the status and a fixed text, so there is no log injection and no stack.
  - The wishlist warn log interpolates only a validated integer id.
  - 500 responses stay generic.
- **Filter:** the `headersSent` guard is correct. 404 still maps to `NOT_FOUND`, and unexpected errors are logged with their stack only on the server.
- **AC-18:** the strict JSON parser plus `malformedJson()` answers `null` with 400 "Request body must be a JSON object", with no parser text.
- **CORS:** unchanged. A preflight from a foreign origin gets no `Access-Control-Allow-Origin`, and credentials are not enabled.
- **New dependency helmet@8.3.0:**
  - Justified by AC-19.
  - Well-known: repository github.com/helmetjs/helmet.
  - Resolved from the default registry with a sha512 integrity hash. There is no `.npmrc` and no tarball URL.
  - No install or lifecycle scripts and no dependencies (`helmet@8.3.0: {}` in the lockfile).
- **Secrets and env:** no `process.env` reads were added. No CI or frontend changes in this diff.
- **Known gzip-inflate test failure:** the production side is fine. A real gzip body that inflates to 200 kB returns 413 `VALIDATION_ERROR` "Request body is too large" with a warn log, so this is only a test defect.

#### Summary

The audit fixes resolve the earlier minor and nit security findings, and the JSON request-body error path is solid. Helmet is registered before the body-error handler, and messages and logs expose nothing. The step is not ready to close: Nest's default urlencoded parser is still registered after `respondToBodyError`, so oversized or bad-charset form bodies still return 500 with an ERROR-level stack trace. Disabling Nest's default parsers (`bodyParser: false`) in `main.ts` and the test app factory fixes it.

### Quality auditor report (re-audit)

#### Checks (run from the repo root)
- `pnpm format:check`: passes.
- `pnpm lint`: passes, no warnings.
- `pnpm typecheck`: passes.
- `pnpm test`: **fails**. shared 148/148, frontend 2/2, backend 150/151 (18 files). The only failure is `request-body.e2e.spec.ts > AC-16: a gzip body that inflates beyond 100 kb is a 413 VALIDATION_ERROR` (expected 413, got 400).
- `pnpm build`: passes, no warnings.
- **AC-20:** met. After the build, `find apps/backend/dist -path '*test-utils*'` and `grep -rl test-utils apps/backend/dist` both return nothing.
- **Test integrity:** clean. `git diff HEAD --stat` over spec, test, test-utils, setup, test-ids, vitest and eslint config paths shows no changes. The only untracked file is `apps/backend/src/common/request-body-error.ts`. There is no `.skip`, `.only` or `.todo`.

#### The failing gzip test: diagnosis confirmed
I sent the same gzip Buffer through supertest to a plain `http` server that records the raw bytes:
- **With `Content-Type: application/json`:** the server received 473 bytes starting `{"type":"Buffer","data":[31,139,8,...`, with no gzip magic bytes. superagent runs every non-string body through the serializer for the Content-Type, which is `JSON.stringify` here.
- **With `application/octet-stream`:** the server received the real 177 gzip bytes, starting `1f 8b`.

So the server gets `Content-Encoding: gzip` with bytes that are not gzip, and 400 `Request body could not be read` is the correct answer. A 413 here would contradict the corrupt-gzip test.

The production code is correct for this case. Against the built server (`PORT=3997 node dist/main.js`), a real gzip body sent with `curl --data-binary` returned 413 `{"statusCode":413,"code":"VALIDATION_ERROR","message":"Request body is too large"}`. It carried `X-Content-Type-Options: nosniff` and the log line was `WARN [RequestBody] 413 Request body is too large`, with no stack.

The test fix belongs to a reopened tests phase: add `.serialize((body) => body)` to that request, or send it with raw `http.request`.

Other runtime probes all match AC-16 to AC-19:

| Request | Response |
|---|---|
| `null` body, or malformed JSON | 400 `Request body must be a JSON object` |
| `charset=utf-99` | 415 |
| Plain body over 100 kb | 413 |
| Bad URI escape (`%E0%A4%A`) | 400 `Request could not be processed` |
| `text/plain` body | 400 zod `Must be a JSON object` |

Every one of these was logged at warn level with no stack.

#### Findings

| Severity | File:line | Issue | Suggested fix |
|---|---|---|---|
| minor | apps/backend/src/common/api-exception.filter.ts:19 | `if (response.headersSent) return;` runs before `toBody`/`logUnexpected`. If an unexpected error happens after headers were sent, it is never logged, which breaks CLAUDE.md "errors never fail silently". The earlier audit asked for "return early (after logging)". | Log the error first (e.g. call `logUnexpected` when it is not an `AppException` or a 4xx `HttpException`), then return if `headersSent`. |
| minor | apps/backend/src/main.ts:12-14 | Fix 2 is not done, and the new comment is still wrong. It says the catch "logs them once", but `PORT=abc node dist/main.js` still logs the config error twice, each time with a full stack: `ERROR [ExceptionHandler] Error: Invalid environment configuration…` and then `ERROR [Bootstrap] Backend failed to start` (exit 1). `progress.md` reports this fix as done. | Make it log once: for example, log only the message in the catch, or don't log again when Nest's handler already has. Then write a comment that matches what happens, and correct `progress.md`. |
| nit | apps/backend/src/config/env.schema.ts:13-16,21 | The earlier nit (the port message repeated four times, and the URL message copied from `ValidationMessage.imageUrl`) is still open. Fix 5 was read as the `Bootstrap` logger context (`BOOTSTRAP_CONTEXT`). | Add a `PORT_MESSAGE` constant and reuse `ValidationMessage.imageUrl`. Or record in `decisions.md` that fix 5 was read differently. |
| nit | apps/backend/nest-cli.json | There is no `"deleteOutDir": true`, and `nest build` does not clean `dist`. AC-20 holds only because `progress.md` documents `rm -rf apps/backend/dist` before building. An old `dist/test-utils` would survive an ordinary `pnpm build`. | Add `"deleteOutDir": true` under `compilerOptions` in `nest-cli.json`. |
| nit | apps/backend/src/common/request-body-error.ts:27-36 | `isBodyParserError` accepts any error with a 4xx numeric `status` that reaches this middleware, not just body-parser ones. That is fine now, since only the parser runs before it, and `decisions.md` explains it. But the name says more than the check does. | Rename it to something like `isClientRequestError`, or note the assumption in the JSDoc. |
| nit | apps/backend/src/common/request-body-error.ts:70 | The warn log has no method or path, so a rejected body cannot be traced to its route. | Log ``${request.method} ${request.originalUrl} ${statusCode} ${message}``. The request argument is currently `_request`. |

#### Status of the earlier quality and merged findings

| # | Earlier finding | Status |
|---|---|---|
| 1 | major: body-parser client errors returned 500 | **resolved** (413/415/400, warn log with no stack, checked at runtime) |
| 2 | minor: 4xx `exception.message` reached the client | **resolved** (fixed `Request could not be processed`) |
| 3 | minor: every 404 `HttpException` gave "Route not found" | **accepted as debt** (`debt.md`) |
| 4 | minor: `WishlistService.list()` dropped ids silently | **resolved** (warns, invariant documented) |
| 5 | minor: `null`/`"x"`/`3` called "not valid JSON" | **resolved** (AC-18 message) |
| 6 | minor: `abortOnError` comment wrong, config logged twice | **open** (see the main.ts finding above) |
| 7 | minor: inline messages in shared schemas | **resolved** (moved into `ValidationMessage`) |
| 8 | minor: AC-15 curl evidence missing from `progress.md` | **resolved** |
| 9 | nit: `X-Powered-By` header | **resolved** (helmet) |
| 10 | nit: test-utils compiled into dist | **resolved** (fragile without `deleteOutDir`, see nit above) |
| 11 | nit: port message repeated in `env.schema.ts` | **open** |
| 12 | nit: `blankToUndefined` exists twice | **accepted as debt** |
| 13 | nit: search trimmed twice | **resolved** |
| 14 | nit: numeric status literals | **resolved** (`HttpStatus.*`) |
| 15 | nit: stored products could be mutated | **resolved** (`Object.freeze`) |
| 16 | nit: no `headersSent` guard | **resolved**, but it now skips logging (minor finding above) |
| 17 | nit: synchronous repository | **accepted as debt** |

The rest of the checklist found nothing. There is no `any`, `@ts-ignore`, `as unknown as`, `!` or `console.log`, and no empty `catch`. The `helmet` dependency is justified in the spec. MUI and accessibility don't apply, since this step has no frontend code.

#### Summary
Format, lint, typecheck and build pass and AC-20 is met. `pnpm test` fails only on the gzip test, which builds its request wrongly; the production code answers a real gzip bomb with 413. Two minor findings remain: an unexpected error after headers are sent is not logged, and the config error is still logged twice under a comment that says it is logged once. Before the step can close, the gzip test needs fixing in a reopened tests phase.

## Final check

Scope: the uncommitted diff after the re-audit fixes (implementation). Auditor: `quality-auditor`, run read-only.

### Checks

- `pnpm format:check`, `lint`, `typecheck`, `test` and `build` all pass with no warnings. Tests: shared 148/148, frontend 2/2, backend 153/153 in 18 files.
- A second incremental `nest build` with `deleteOutDir` still produces the full output, so the `tsBuildInfoFile` fix works.
- **AC-20:** after `pnpm build`, `apps/backend/dist` contains no test-utils code (no `test-utils`, `createTestApp`, `product-fixtures` or `catch-error`).
- **Bad config (`PORT=abc node apps/backend/dist/main`):** exits with code 1 and logs exactly one `[ExceptionHandler]` error with one stack, and no `[Bootstrap]` entry.
- **AC-21 re-checked by curl against `dist/main`:** the request with `charset=foo` gets 400 `VALIDATION_ERROR`. A corrupt brotli body gets 400 `Request body could not be read`.
- **Test integrity:** the diff touches no spec, test or test-utils file, and `apps/backend/src` has no `.only`, `.skip` or `.todo`.

### Findings

| Severity | File:line                                                         | Finding                                                                                                                                                                                                                                                                       | Suggested fix                                                                                                                                                                                       |
| -------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| minor    | `apps/backend/src/main.ts:30`, `progress.md:217`                  | The comment and progress.md say the catch handles failures Nest does not log itself, "e.g. listen errors". That is wrong: Nest logs listen errors too. On a port already in use, `EADDRINUSE` is logged by `[NestApplication]` and then again, with the stack, by `[Bootstrap]`. Exit code is 1. | Correct the comment and progress.md: the catch covers errors Nest rethrows after `create` (listen errors, already logged by Nest in short form) and adds the stack. Or record the double log in debt.md. |
| minor    | `debt.md:10`                                                      | The entry "Gzip-bomb test cannot pass as written" is stale. The re-audit tests phase fixed the test, and it passes.                                                                                                                                                         | Remove the entry or mark it resolved.                                                                                                                                                               |
| minor    | `apps/backend/src/common/request-body-error.ts:42-58`, `progress.md:225` | The `Z_*` / `ERR__ERROR_*` branch matches any error with such a `code`, without checking `status === 400`. Only gzip is tested. The deflate and brotli paths are untested, and so are the negative cases (unknown `type`, or a non-zlib error with a `Z_` code). progress.md says "AC-16 tests required this" for all three formats. | Also require `status === 400` in `isDecompressionError`. Add debt.md entries for the missing tests. Change progress.md to say gzip is tested and deflate and brotli were checked by curl.             |
| nit      | `decisions.md:125`                                                | The earlier decision "Any error with a 4xx numeric `status` is a body error" is not marked as superseded.                                                                                                                                                                     | Add "(superseded by Re-audit — implement phase)".                                                                                                                                                   |
| nit      | `apps/backend/src/common/request-body-error.ts:24,27`             | `entity.verify.failed` and `parameters.too.many` can never be raised today, because no `verify` option is set and the urlencoded parser is off. Both are harmless and documented.                                                                                                                                       | Optional.                                                                                                                                                                                           |
| nit      | `apps/backend/src/common/api-exception.filter.ts:19-20`           | When headers were already sent, an expected 4xx or `AppException` is dropped without a log. Unexpected errors and 5xx are still logged first.                                                                                                                                       | None required.                                                                                                                                                                                      |

No blocker or major findings.

Ready to commit: yes
