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

## Amendments from the audit
