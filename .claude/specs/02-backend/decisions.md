# 02-backend — decisions

Decisions taken during this step: context, options considered, choice, reason.

## Contract chosen by tests

Details the plan leaves open, fixed by the tests phase. Each was checked against a throwaway implementation written from the plan outside the repo.

- **Test helper.** `src/test-utils/create-test-app.ts` exports `createTestApp(options?)`. It builds a testing module with `imports: [AppModule]` (plus optional extra `controllers`), creates a `NestExpressApplication` with `logger: false` (or a supplied `LoggerService`), calls `configureApp(app)` before `app.init()` and returns the app. The tests close it in `afterEach`. The same file exports `RecordingLogger`, which records calls so AC-10 can check what was logged.
- **`configureApp` signature.** It is called synchronously with the app before `init()`. Its parameter may be typed `INestApplication` or `NestExpressApplication`; the helper passes a `NestExpressApplication`, which fits both. It must not return a promise that needs awaiting.
- **`AppException` shape.** An instance exposes public `statusCode`, `code`, `message` and `details` (as passed to the constructor) and is an `Error`. The factories return `AppException` instances. Tests check these with `toMatchObject`, so extending `HttpException` is allowed but not required.
- **`ZodValidationPipe` call.** Tests call the pipe through Nest's `PipeTransform` interface (`transform(value, metadata)`), the way Nest calls it. An implementation may declare `transform(value)` alone. The details `path` joins the issue path with dots (`filter.ids.1`). When `rootPath` is given and the issue path is empty, the path is the root path alone (`productId`). Details keep zod's issue order, one entry per issue.
- **`ProductsRepository` input.** The constructor takes `unknown`, since the tests pass invalid data such as `null`, an object or products with bad fields. It must throw for all of these. The error message is not asserted.
- **`WISHLIST_REPOSITORY`.** Must be a string or a symbol. Tests use `InMemoryWishlistRepository` directly and pass it to the `WishlistService` constructor as the second argument.
- **Error bodies.** Domain and route errors are compared with `toEqual`, so they carry no `details` and no extra keys. Validation errors from the pipe are compared with `toEqual` including the full `details` array, so one invalid field yields exactly one detail. Two exceptions are asserted only by message: the extra-field case (the zod `unrecognized_keys` issue has an empty path, so the plan's "join the path" rule gives `''`) and the malformed-JSON case (`details` not specified).
- **Messages beyond the task-1 list.** Messages are asserted exactly only where task 1 gives one. A present but invalid `productId` (string, `null`, boolean, decimal, `0`, negative) uses `Must be a positive integer`; only a missing (`undefined`) value uses `Required`. Unknown product type uses `Must be one of: …` on `ProductTypeSchema` itself, so `ProductSchema` and `ProductQuerySchema` inherit it. Every missing `ProductSchema` field is `Required`, and any bad `image` value is `Must be an http or https URL`. Elsewhere, for example a JSON array body or a repeated `?search`, the tests only check that no message contains `Invalid input` or regex-like characters (`\`, `^`, `$`, `[…]`, `(?`).
- **Scope of the "no raw zod text" sweep (AC-11).** It covers the client-facing input schemas (`ProductIdParamSchema`, `AddToWishlistSchema`, `ProductQuerySchema`, `ProductTypeSchema`), plus `ProductSchema` for a non-http image and an empty object. Wrong-type values for `ProductSchema` fields (for example `price: 'x'`) are not swept: that schema validates server data and responses, not client input.
- **Malformed JSON.** Asserted as 400, `application/json`, `VALIDATION_ERROR`, `Request body is not valid JSON`, with no parser text (`Unexpected`, `position`, `SyntaxError`) in the body. Nest's router turns body-parser `SyntaxError`s into a plain `BadRequestException` before filters run (`RoutesResolver.mapExternalException`). Non-`SyntaxError` errors pass through. The reference used `app.useBodyParser('json')` plus an Express error middleware in `configureApp` that turns `entity.parse.failed` into an `AppException`. The implementer may choose another approach.
- **Other `HttpException`s.** Mapping to "closest code" is asserted only where it is unambiguous: `BadRequestException` → 400 `VALIDATION_ERROR`, a thrown `NotFoundException` → 404 `NOT_FOUND`, `ForbiddenException` keeps 403 in the `ApiError` shape (code not asserted). Messages are not asserted.
- **Logging on 500.** Captured through a `LoggerService` passed to the app. Some `error`-level entry must contain `secret detail` and a stack trace (a frame or `ThrowingController`). Any `Logger` usage that goes through Nest's logger qualifies.
- **CORS.** The default origin is checked on a simple GET and on a preflight. A second file (`src/config/cors-origin.e2e.spec.ts`) stubs `CORS_ORIGIN=https://shop.example.com` in `vi.hoisted`, before `AppModule` is imported. It checks that the configured origin is allowed and the default one is not, so the origin cannot be hard-coded. Any foreign origin must get no `access-control-allow-origin` header, so the `cors` option cannot be a bare string: with a string the header is always sent.
- **`validateEnv` errors.** An invalid `PORT` must produce a message containing `PORT` and not `CORS_ORIGIN`, and the reverse. Invalid `NODE_ENV` must name `NODE_ENV`. Unrelated variables (`PATH`, `HOME`) are ignored, and the return value contains only the three keys. `PORT` bounds `1` and `65535` are accepted; `65536`, `3000.5` and `-1` are rejected.
- **Data.** "data/products.json" in the plan is read as the existing `apps/backend/src/data/products.json`. The e2e tests compare against that file.
- **Audit amendments (AC-16 to AC-19).** Checked against body-parser 2.2.2 with a scratch probe outside the repo.
  - AC-16 bodies are compared with `toEqual` (`statusCode`, `code`, `message`, no `details`), `application/json`. Cases: a 110 kb JSON body and a small gzip body that inflates past 100 kb (413, body-parser `entity.too.large`); `charset=iso-8859-1` and `charset=utf-99` (415, `charset.unsupported`); `Content-Encoding: compress` and `x-unknown` (415, `encoding.unsupported`); `Content-Encoding: gzip` with plain bytes (400, status 400 with no `type`). `utf-7` and `br` are accepted by body-parser, so they are not used. The wishlist stays empty after each case.
  - AC-16 logging: after bootstrap entries are cleared, the request must produce at least one `warn` entry, no `error` entry, and no entry whose arguments include an `Error` or a stack frame. The warn message text is not asserted.
  - AC-17: `ForbiddenException`, `BadRequestException`, `HttpException(…, 405)` and `UnprocessableEntityException` thrown with `secret detail` are compared with `toEqual` and `secret detail` must not appear in the response text. `NotFoundException('secret detail')` must give exactly `{ 404, NOT_FOUND, 'Route not found' }` (regression guard for the scope note; passes today).
  - AC-18: malformed JSON and the raw bodies `null`, `"x"`, `3` are asserted by message with `toMatchObject` (as for the old AC-7 case, `details` is left open), plus no parser text (`Unexpected`, `position`, `SyntaxError`). A JSON array is not in the AC-18 list and passes body-parser's strict mode, so the AC-7 array test keeps `Request validation failed` with details.
  - AC-19 lives in `src/security-headers.e2e.spec.ts` and checks a 200 (`GET /api/store-name`), a 404 (unknown route) and a request-body error (malformed JSON). The last one means helmet must apply to responses written by the body-parser error handling too, so it must be registered before that handler. Helmet itself is not imported by tests.
- **Re-audit (AC-21 and the gzip test).**
  - AC-21 cases (`src/common/request-body.e2e.spec.ts` › `non-JSON bodies (JSON-only API)`): a ~200 kB `application/x-www-form-urlencoded` body, and `productId=1` sent as `application/x-www-form-urlencoded; charset=foo`, both to `POST /api/wishlist`. The assertions are status `>= 400` and `< 500`, a body that parses with `ApiErrorSchema`, `statusCode` equal to the response status, a code from `ErrorCode` and a string message. The exact status, code and message are not asserted, because AC-21 does not fix them. Today, with `bodyParser: false`, the answer is 400 `VALIDATION_ERROR` `Request validation failed` (the body is never parsed, so the pipe sees `undefined`). Logging is not asserted for AC-21.
  - The gzip-bomb test sends its bytes with Node `fetch` after `app.listen(0, '127.0.0.1')`, not with supertest. superagent JSON-serialises a Buffer whenever the content type is JSON, and `.serialize((b) => b)` does not typecheck: superagent's `Serializer` returns `string`, and a cast would hide that. The test checks the gzip magic bytes (`1f 8b`) before sending. The shared assertion helper now takes a small structural `HttpResult` (`status`, `headers`, `body`), so supertest and fetch results both fit.
  - The corrupt-gzip test is unchanged. It sends a string, which superagent writes as-is, so the server really gets non-gzip bytes with `Content-Encoding: gzip`. It is testing what it claims to.

## Tests phase: dependencies

- **`supertest` and `@types/supertest` as backend dev dependencies.**
  - Context: AC-2 to AC-10, AC-13 and AC-14 are verified over HTTP; the plan lists both packages, to be added in the tests phase.
  - Options: `supertest`; Node `fetch` against `app.listen(0)`; Nest `app.inject` (Fastify only, not available on the Express adapter).
  - Choice: `supertest@^7.3.2`, `@types/supertest@^7.2.1` (latest stable on npm at the time), dev only in `apps/backend`.
  - Reason: the standard tool for Nest e2e tests and the one named in the `testing` skill; it runs requests against the in-process HTTP server without a fixed port, so one fresh app per test stays cheap and isolated. The install only repeated the existing `eslint-plugin-react-hooks` peer warning (see step 01 debt).

- **`plan.md` formatted with Prettier.**
  - Context: the prompt asks for the plan text exactly as given, but its table is not padded, so `pnpm format:check` (part of the definition of done) failed.
  - Options: leave it as it is and break `format:check`; add the spec to `.prettierignore`; format it.
  - Choice: format it with Prettier.
  - Reason: only whitespace changes, so the content stays exactly as given, and specs stay under the repo-wide format check. Only verbatim logs (`PROMPTS.md`, `audit.md`) are excluded.

## Implement phase

Decisions given by the implement prompt, recorded before delegating.

- **Path of an unexpected field.**
  - Context: `.strict()` schemas raise one zod `unrecognized_keys` issue with an empty path and the offending names in `keys`. The plan's "join the path" rule would give `path: ''`, which tells the client nothing. The tests assert only the message for this case.
  - Options: keep the empty path; use the root path; report the key name.
  - Choice: report each unexpected key with its name as the path (for example `extra`, or `filter.extra` when nested).
  - Reason: `details[].path` exists so the client can point at the offending field; an empty path cannot.

- **Blank environment values.**
  - Context: an `.env` line such as `PORT=` yields an empty string, which would fail `PORT` parsing or set an empty `CORS_ORIGIN`.
  - Options: reject blank values; treat them as unset.
  - Choice: a blank value is treated as unset, so the default applies.
  - Reason: `KEY=` in a dotenv file is the common way to leave a value unset; failing start-up for it would be surprising. Invalid non-blank values still fail.

- **Malformed JSON body detection.**
  - Context: Nest's router turns body-parser `SyntaxError`s into a plain `BadRequestException` before exception filters run, so the parse failure is hard to recognise in the filter.
  - Options: recognise the body-parser error (`type === 'entity.parse.failed'`) in the global filter; an Express error middleware in `configureApp`.
  - Choice: left to the implementer, filter preferred; the choice and its reason are recorded below by the implementer.

- **Malformed JSON body: choice.**
  - Context: Nest's `RoutesResolver.mapExternalException` rewrites any body-parser `SyntaxError` into `new BadRequestException(err.message)` before the filter runs, so the filter sees only a 400 with the parser text and no `type`.
  - Options: recognise the body-parser error in `ApiExceptionFilter` (only possible by matching the parser's message text, which is fragile); an Express error middleware in `configureApp`, placed right after an explicit `app.useBodyParser('json')`.
  - Choice: the error middleware. It checks `type === 'entity.parse.failed'`, answers 400 `VALIDATION_ERROR` `Request body is not valid JSON` through `malformedJson()` and `toApiError()`, and passes every other error on with `next(error)`.
  - Reason: the original error type is already lost when the filter runs, so the middleware is the only place that sees it reliably. The filter keeps mapping a plain `BadRequestException` to `Request validation failed`.
  - Superseded by AC-18: the message is now `Request body must be a JSON object`.

- **Client-facing messages live in `@catalog/shared`.**
  - Context: task 1 needs messages on the shared schemas, and the "Required" text must differ from the "invalid value" text for the same field.
  - Options: per-schema string messages; a small helper `requiredOr(message)` that returns `Required` when the input is `undefined`.
  - Choice: `validation-messages.ts` exports `ValidationMessage` and `requiredOr`; `ProductIdSchema` is extracted in `product.ts` and reused by `ProductSchema` and `AddToWishlistSchema`.
  - Reason: one place for the texts, no duplicated id rule, and the "Required" / "Must be ..." split needs the input value.

- **Other 4xx `HttpException`s.**
  - Context: `ErrorCode` has no code for 401/403/405/413 and similar.
  - Options: add error codes (a contract change outside this step); map to `VALIDATION_ERROR`.
  - Choice: any `HttpException` below 500 keeps its status; 404 becomes `NOT_FOUND` `Route not found`; 400 and the rest become `VALIDATION_ERROR`. A 5xx `HttpException` and anything else becomes `INTERNAL_ERROR` and is logged.
  - Reason: the plan says "closest code" and the contract's code list is fixed.

## Amendments from the audit

Decisions given by the audit-fixes prompt (spec and tests phase).

- **Request-body errors reuse `VALIDATION_ERROR`.**
  - Context: AC-16 adds 413, 415 and undecodable-body (400) responses; `ErrorCode` has no code for them.
  - Options: add new error codes to `@catalog/shared`; reuse `VALIDATION_ERROR` with a specific status and message.
  - Choice: reuse `VALIDATION_ERROR`; the HTTP status and the fixed message tell the cases apart.
  - Reason: the shared error-code contract from step 01 stays unchanged, so the frontend mapping needs no change.

- **Helmet for security headers.**
  - Context: the audit noted missing standard security headers and the `x-powered-by: Express` banner.
  - Options: set headers by hand; `helmet`.
  - Choice: `helmet` as a backend runtime dependency, applied in `configureApp` (AC-19).
  - Reason: a standard hardening step for Express apps, maintained upstream, one line to apply; added after the audit, not in the original plan.

- **Size limit for AC-16.**
  - Context: AC-16 says "over the size limit" without a value.
  - Options: keep the body parser default (100 kb); introduce a smaller or configurable limit.
  - Choice: keep the default 100 kb.
  - Reason: most conservative reading; no new config surface. A wishlist body is a few bytes.

- **Scope of AC-17.**
  - Context: AC-17 says "any other 4xx `HttpException`"; AC-10 already fixes 404 `Route not found` for an unknown route, which Nest raises as `NotFoundException`.
  - Choice: `NotFoundException` keeps 404 `NOT_FOUND` `Route not found`; every other non-`AppException` 4xx (including a plain `BadRequestException`) gets `VALIDATION_ERROR` `Request could not be processed`. This replaces the earlier `Request validation failed` for a plain `BadRequestException`; the pipe's `validationFailed` keeps `Request validation failed`.
  - Reason: keeps AC-10 intact and leaks no exception message.

- **AC-7 test reopened.**
  - Context: AC-18 replaces the malformed-JSON message from AC-7.
  - Choice: the tests phase is explicitly reopened by the prompt for that one assertion; no other existing test is changed.

## Audit fixes — implement phase

- **Body errors detected in one Express error middleware.**
  - Context: Nest rewrites body-parser errors into a plain `BadRequestException` before filters run.
  - Options: match message text in the filter; middleware after the parser.
  - Choice: `respondToBodyError` (`common/request-body-error.ts`) right after `useBodyParser('json')`. Any error with a 4xx numeric `status` is a body error (body-parser errors carry `type`; a zlib error from a corrupt gzip body has `status: 400` but no `type`, so `type` is not required). Mapping by `type`: `entity.parse.failed` → 400 `Request body must be a JSON object`; `entity.too.large` → 413; `charset.unsupported` / `encoding.unsupported` → 415; anything else → 400 `Request body could not be read`. Non-matching errors go on with `next(error)`. Logged with `Logger.warn` as `<status> <message>`, never an Error or stack.
  - Reason: the original type is gone by the time the filter runs. `null`, `"x"` and `3` are rejected by body-parser's strict mode as parse failures, so they share the malformed-JSON path.

- **Helmet first, defaults.**
  - Choice: `helmet@^8.3.0` with default options, `app.use(helmet())` as the first call in `configureApp`, so even body-error responses carry the headers; it also removes `x-powered-by`.
  - Reason: defaults are the maintained baseline; the API serves JSON only, so no option needs tuning.

- **`ErrorMessage` constants.** Fixed client messages for errors raised outside the shared schemas live in `ErrorMessage` (`common/app.exception.ts`); shared-schema texts moved into `ValidationMessage` (new keys `jsonObject`, `nameText`, `nameEmpty`, `priceNumber`, `priceNegative`, `singleValue`; wording unchanged).

- **`tsconfig.build.json` excludes `src/test-utils`** (AC-20); `tsc --noEmit` still type-checks it through `tsconfig.json`.

- **Stored products are frozen with `Object.freeze`** (shallow; a `Product` has only primitive fields).

- **Test defect found (blocker, not changed).** `AC-16: a gzip body that inflates beyond 100 kb is a 413` sends a gzip `Buffer` with `Content-Type: application/json` through supertest. superagent JSON-serialises the Buffer (`{"type":"Buffer","data":[...]}`, 411 bytes, verified), so the server sees non-gzip bytes with `Content-Encoding: gzip` and the correct answer is 400 `Request body could not be read` (zlib "incorrect header check"). The test can only pass if corrupt gzip were answered 413, which contradicts the corrupt-gzip test and AC-16. A real gzip bomb (191 bytes on the wire, 110 kb inflated, sent with curl) correctly returns 413. The test needs to send the buffer in a way superagent does not serialise (for example `.set('Content-Type', 'application/octet-stream')` is not possible because the JSON parser would skip it; use `.serialize((b) => b)` or `http.request`).

## Re-audit — tests phase

- **AC-21: JSON bodies only, Nest's default body parsers disabled.**
  - Context: the re-audit found that Nest's default urlencoded parser is registered during `init()`, after `respondToBodyError`, so an oversized or bad-charset form body gets 500 `INTERNAL_ERROR` with an ERROR-level stack.
  - Options: `bodyParser: false` so only the JSON parser runs; or also register `useBodyParser('urlencoded')` before `respondToBodyError`.
  - Choice: `bodyParser: false` in `main.ts` and in `src/test-utils/create-test-app.ts`; only the JSON parser configured in `configureApp` runs.
  - Reason: the API contract is JSON-only, and every enabled parser must go through the body-error handling. A parser the API does not need is attack surface with no benefit.

## Re-audit — implement phase

- **Body-error handler recognises body-parser errors by `type`, not by 4xx status.**
  - Context: the handler answered any error with a 4xx `status`, so unrelated errors were rewritten.
  - Options: any 4xx; an allowlist of body-parser/raw-body `type` values.
  - Choice: allowlist `entity.parse.failed` (400 malformed JSON), `entity.too.large` (413), `charset.unsupported` and `encoding.unsupported` (415), and `entity.verify.failed`, `request.aborted`, `request.size.invalid`, `parameters.too.many` (answered as 400 unreadable body). Failed decompression carries no `type` (body-parser only sets status 400), so zlib errors (`code` starting `Z_`) and brotli errors (`ERR__ERROR_`) are also recognised and answered as 400 unreadable body. Left out: `stream.encoding.set` and `stream.not.readable`, which are 500s from server-side misuse and belong to the filter.
  - Reason: the types come from body-parser and raw-body in `node_modules`; other errors keep the standard path and the 500 logging.
- **Bad config logging: default `abortOnError`.** Nest logs start-up errors with their stack before rethrowing when `abortOnError: false`, so the catch duplicated it. With the default, Nest logs once and exits 1.
