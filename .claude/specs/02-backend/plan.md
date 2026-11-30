# Step 02 — Backend API

## Goal

Products and wishlist API exactly as the contract table in CLAUDE.md: validated config, one validation pipe, one error format, user-facing validation messages.

## Dependencies

`@nestjs/config` (implementer); dev: `supertest`, `@types/supertest` (added in the tests phase).

## Tasks

1. **User-facing validation messages (audit finding R-3 from step 01).** Shared schemas define explicit messages so clients never see raw zod messages or regex sources:
   - unknown product type: `Must be one of: Electronics, Books, Clothing`
   - search too long: `Must be at most 100 characters`
   - invalid product id (body or path): `Must be a positive integer`
   - invalid image URL: `Must be an http or https URL`
   - missing required field: `Required`
   - unexpected field in a strict object: `Unknown field`
2. **Config** (`src/config/`): `ConfigModule.forRoot({ isGlobal: true, validate: validateEnv })`. `EnvSchema`: `PORT` (coerced integer 1–65535, default 3000), `CORS_ORIGIN` (http(s) URL, default `http://localhost:5173`), `NODE_ENV` (`development | test | production`, default `development`). Invalid values throw an error whose message names the variable. Typed access through `ConfigService<Env, true>`. No `process.env` reads outside this folder. `apps/backend/.env.example` lists every variable with its default.
3. **Common** (`src/common/`):
   - `AppException(statusCode, code, message, details?)` with small factories: `productNotFound(id)`, `alreadyInWishlist(id)`, `notInWishlist(id)`, `validationFailed(details)`.
   - `ZodValidationPipe(schema, rootPath?)`: on failure throws `validationFailed` with `details` from zod issues — `path` is the issue path joined with dots, prefixed by `rootPath` when given (used for route params, for example `productId`); `message` is the issue message.
   - Global `ApiExceptionFilter`: `AppException` → its own shape; unknown route → 404 `NOT_FOUND` `Route not found`; malformed JSON body → 400 `VALIDATION_ERROR` `Request body is not valid JSON`; any other `HttpException` → its status with the closest code; anything else → 500 `INTERNAL_ERROR` `Something went wrong. Please try again.`, with the original error and stack logged through `Logger` and never sent to the client.
   - Top-level messages: `VALIDATION_ERROR` → `Request validation failed`; `PRODUCT_NOT_FOUND` → `Product {id} does not exist`; `ALREADY_IN_WISHLIST` → `Product {id} is already in the wishlist`; `NOT_IN_WISHLIST` → `Product {id} is not in the wishlist`.
4. **App setup**: `src/app.setup.ts` exports `configureApp(app)` — global prefix `api`, CORS restricted to `CORS_ORIGIN`, global filter, shutdown hooks. `main.ts` uses it, takes the port from config, logs through `Logger`, and `bootstrap().catch(...)` logs and exits with code 1.
5. **Products** (`src/products/`): `ProductsRepository` receives the raw data, validates it with `ProductListSchema` and rejects duplicate ids at construction; the module provides it with `data/products.json`. `ProductsService.findAll(query)` filters by `type` and by case-insensitive substring of `name`, combined, preserving data order; `findById(id)`. `GET /products` validates the query with `ZodValidationPipe(ProductQuerySchema)` and returns `{ items }`.
6. **Wishlist** (`src/wishlist/`): `WishlistRepository` interface behind the `WISHLIST_REPOSITORY` token; `InMemoryWishlistRepository` keeps ids in insertion order. `WishlistService`: `list()` returns products in insertion order; `add(id)` throws `productNotFound` or `alreadyInWishlist` and returns the product; `remove(id)` throws `notInWishlist`. Controller: `GET /wishlist` → `{ items }`; `POST /wishlist` (body via `AddToWishlistSchema`) → 201 `{ item }`; `DELETE /wishlist/:productId` (param via `ProductIdParamSchema` with root path `productId`) → 204 with an empty body.
7. `GET /store-name` keeps working.

## Contract for tests

- Unit tests live next to the code as `*.spec.ts`; HTTP tests as `src/**/*.e2e.spec.ts`; a shared helper in `src/test-utils/create-test-app.ts` builds the app from `AppModule` and applies `configureApp`, one fresh app per test.
- Modules and exports:
  - `src/config/env.schema.ts`: `EnvSchema`, `type Env`, `validateEnv(raw: Record<string, unknown>): Env`
  - `src/common/app.exception.ts`: `AppException`, `productNotFound`, `alreadyInWishlist`, `notInWishlist`, `validationFailed`
  - `src/common/zod-validation.pipe.ts`: `ZodValidationPipe`
  - `src/common/api-exception.filter.ts`: `ApiExceptionFilter`
  - `src/app.setup.ts`: `configureApp`
  - `src/products/products.repository.ts`: `ProductsRepository` (constructor takes raw data; `findAll(): Product[]`, `findById(id): Product | undefined`)
  - `src/products/products.service.ts`: `ProductsService` (constructor takes `ProductsRepository`; `findAll(query: ProductQuery): Product[]`, `findById(id): Product | undefined`)
  - `src/wishlist/wishlist.repository.ts`: `WISHLIST_REPOSITORY`, `WishlistRepository` (`list(): number[]`, `has(id): boolean`, `add(id): void`, `remove(id): boolean`), `InMemoryWishlistRepository`
  - `src/wishlist/wishlist.service.ts`: `WishlistService` (constructor takes `ProductsService` and a `WishlistRepository`)
- Response bodies are parsed with the shared schemas. Error tests assert `statusCode`, `code` and, where the plan gives one, the exact message.

## Acceptance criteria

| ID    | Criterion                                                                                                                                                                                                                                                                     | Verified by |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| AC-1  | `validateEnv` applies the defaults when variables are missing, and throws with the variable name for `PORT` = `abc`, `0`, `70000` and for `CORS_ORIGIN` = `not-a-url`, `ftp://x.y`.                                                                                           | test        |
| AC-2  | `GET /api/products` → 200 with all 10 products in data order.                                                                                                                                                                                                                 | test        |
| AC-3  | `?type=Books` returns only books; `?type=` returns all; `?type=Toys` and `?type=books` → 400 `VALIDATION_ERROR` with `details` path `type` and message `Must be one of: Electronics, Books, Clothing`.                                                                        | test        |
| AC-4  | Search is a case-insensitive substring of the name: `clean` and `  CODE  ` find "Clean Code"; search combines with type; no match → 200 `{ items: [] }`; 101 characters → 400 with path `search` and message `Must be at most 100 characters`.                                | test        |
| AC-5  | `GET /api/wishlist` → 200 `{ items: [] }` on a fresh app; after adding products 3 then 1 it returns them in that order.                                                                                                                                                       | test        |
| AC-6  | `POST /api/wishlist` `{ "productId": 3 }` → 201 `{ item }` with product 3.                                                                                                                                                                                                    | test        |
| AC-7  | `POST /api/wishlist` with `{}`, `{ "productId": "3" }`, `{ "productId": 1.5 }`, `{ "productId": 0 }`, `{ "productId": 1, "extra": true }`, a JSON array, or a malformed JSON body → 400 `VALIDATION_ERROR` in the unified shape; field errors carry the messages from task 1. | test        |
| AC-8  | Unknown product `999` → 404 `PRODUCT_NOT_FOUND`; adding the same product twice → 409 `ALREADY_IN_WISHLIST`, and the wishlist still contains it once.                                                                                                                          | test        |
| AC-9  | `DELETE /api/wishlist/3` after adding it → 204 with an empty body; repeating it → 404 `NOT_IN_WISHLIST`; `/api/wishlist/abc` and `/api/wishlist/0x10` → 400 with path `productId` and message `Must be a positive integer`.                                                   | test        |
| AC-10 | Unknown route → 404 `NOT_FOUND` `Route not found`. `ApiExceptionFilter` turns a plain `Error('secret detail')` into 500 `INTERNAL_ERROR` with the message `Something went wrong. Please try again.` and no trace of `secret detail` in the body.                              | test        |
| AC-11 | Shared schemas produce the messages from task 1; no validation message contains a regex source or the text `Invalid input`.                                                                                                                                                   | test        |
| AC-12 | `ProductsRepository` throws on invalid data and on duplicate ids.                                                                                                                                                                                                             | test        |
| AC-13 | `GET /api/store-name` → 200 `{ "name": "The Tech Library" }`.                                                                                                                                                                                                                 | test        |
| AC-14 | A request with `Origin: http://localhost:5173` gets `access-control-allow-origin: http://localhost:5173`; a request with another origin gets no such header.                                                                                                                  | test        |
| AC-15 | Definition of done from CLAUDE.md; `pnpm dev` serves every endpoint; the report includes a `curl` example and the real response for each endpoint.                                                                                                                            | command     |

## Amendments from the audit

These amend the tasks and acceptance criteria above. Where they conflict, this section wins.

| ID    | Criterion                                                                                                                                                                                                                                                                                                                                                                    | Verified by |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| AC-16 | Request-body errors use the `ApiError` shape with code `VALIDATION_ERROR` and are logged at warn level without a stack: a body over the size limit → 413 `Request body is too large`; an unsupported charset or content encoding → 415 `Unsupported request body encoding`; a body that cannot be decoded (for example corrupt gzip) → 400 `Request body could not be read`. | test        |
| AC-17 | Any other 4xx `HttpException` returns its status with code `VALIDATION_ERROR` and the fixed message `Request could not be processed`; the exception's own message never reaches the client.                                                                                                                                                                                  | test        |
| AC-18 | A malformed JSON body, or a JSON body that is not an object (`null`, `"x"`, `3`), → 400 `VALIDATION_ERROR` with the message `Request body must be a JSON object`. This replaces the message in AC-7.                                                                                                                                                                         | test        |
| AC-19 | Security headers via helmet: responses include `x-content-type-options: nosniff` and do not include `x-powered-by`.                                                                                                                                                                                                                                                          | test        |
| AC-20 | `apps/backend/dist` contains no `test-utils` code.                                                                                                                                                                                                                                                                                                                           | command     |
| AC-21 | The API accepts JSON bodies only. Nest's default body parsers are disabled; only the JSON parser configured in `configureApp` runs. An oversized or bad-charset `application/x-www-form-urlencoded` body never produces a 500: it gets a 4xx response in the `ApiError` shape.                                                                                               | test        |

Scope notes (conservative readings, see `decisions.md`):

- AC-16: "the size limit" is the JSON body parser's default (100 kb); no new limit is introduced.
- AC-17: "other" means not an `AppException`, not a request-body error (AC-16, AC-18) and not a `NotFoundException`, which keeps 404 `NOT_FOUND` `Route not found` (AC-10). A plain `BadRequestException` is covered by AC-17.
- AC-19: adds the `helmet` runtime dependency to `apps/backend` (implementer).

### Non-behavioural fixes for the implement phase

No new tests; checked by review and the audit.

1. `WishlistService.list()` logs a warning for a stored id that has no product, and the invariant (ids are only stored after `add` found the product; products are static) is documented at that point.
2. `main.ts`: correct the `abortOnError` comment, and log an invalid config only once.
3. Every inline validation message in the shared schemas moves into `ValidationMessage`.
4. `progress.md` records the curl example and the real response for every endpoint (AC-15).
5. One constant for the port log message.
6. `HttpStatus.*` instead of numeric status literals.
7. Search is trimmed only in the schema, not again in the service.
8. Stored products are frozen.
9. `ApiExceptionFilter` returns early when the response headers were already sent.

## Out of scope

Persistence, authentication, pagination, rate limiting, OpenAPI.
