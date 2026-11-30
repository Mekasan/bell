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
