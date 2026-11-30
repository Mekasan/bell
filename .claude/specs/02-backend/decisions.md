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
