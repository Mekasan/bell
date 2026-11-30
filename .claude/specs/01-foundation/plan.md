# Step 01 — Foundation and shared contracts

## Goal

Tooling, hygiene and the shared contract package, so every next step builds on green checks. No feature code.

## Tasks

1. **Hygiene**
   - `.gitignore` (already tracked: merge these entries into it, do not create a new file): `node_modules`, `dist`, `coverage`, `*.tsbuildinfo`, `.env`, `.env.*` (but keep `.env.example`), `.DS_Store`, `.idea/`, `.claude/settings.local.json`.
   - Root `package.json` `engines.node` → `^20.19.0 || >=22.13.0` (required by ESLint 10 and Vite 8). Add `.nvmrc` with `22`.
   - Add a root `.prettierrc` with `"singleQuote": true` to match the scaffold's style, and make `format` / `format:check` cover `packages/**` as well as `apps/**`.
2. **Typecheck script**: a `typecheck` script in every workspace package (`tsc --noEmit`, or `tsc -b --noEmit` where project references require it) and a root `typecheck` running `pnpm -r run typecheck`. Frontend config files (`vite.config.ts`, `vitest.config.ts`) are type-checked via `tsconfig.node.json`.
3. **Backend build hygiene**
   - Test files are excluded from the production build (for example a `tsconfig.build.json` used by `nest build`; the main `tsconfig.json` stays for typecheck and editors).
   - Backend vitest currently warns that `esbuild: false` has no effect (Vite 8 no longer transforms with esbuild). Remove the cause while keeping the SWC decorator transform working.
4. **Shared package `@catalog/shared`** in `packages/shared`; add `packages/*` to `pnpm-workspace.yaml`.
   - `src/product.ts`
     - `ProductTypeSchema = z.enum(['Electronics', 'Books', 'Clothing'])`
     - `ProductSchema = z.object({ id: z.number().int().positive(), name: z.string().min(1), type: ProductTypeSchema, price: z.number().nonnegative(), image: z.url() })`
     - `ProductListSchema = z.array(ProductSchema)`
   - `src/catalog.ts`
     - `ProductQuerySchema`: `type` optional `ProductTypeSchema`; `search` optional string, trimmed, max 100; an empty string after trimming becomes `undefined`. An empty or whitespace-only `type` is treated as not provided (`undefined`); the 100-character limit on `search` applies after trimming.
     - `ProductsResponseSchema = z.object({ items: z.array(ProductSchema) })`
   - `src/wishlist.ts`
     - `AddToWishlistSchema = z.strictObject({ productId: z.number().int().positive() })`
     - `ProductIdParamSchema = z.coerce.number().int().positive()`
     - `WishlistResponseSchema = z.object({ items: z.array(ProductSchema) })`
     - `WishlistItemResponseSchema = z.object({ item: ProductSchema })`
   - `src/store.ts`: `StoreNameResponseSchema = z.object({ name: z.string() })`
   - `src/errors.ts`
     - `ErrorCode` const object: `VALIDATION_ERROR`, `PRODUCT_NOT_FOUND`, `ALREADY_IN_WISHLIST`, `NOT_IN_WISHLIST`, `NOT_FOUND`, `INTERNAL_ERROR`, with `ErrorCodeSchema`.
     - `ApiErrorSchema = z.object({ statusCode: z.number().int(), code: ErrorCodeSchema, message: z.string(), details: z.array(z.object({ path: z.string(), message: z.string() })).optional() })`
   - `src/index.ts` re-exports every schema and its `z.infer` type (`Product`, `ProductType`, `ProductQuery`, `ApiError`, `StoreNameResponse`, …).
   - Use the zod v4 API (`z.url()`, `z.strictObject`), not v3 idioms.
   - **Dual build**: ESM to `dist/esm` (frontend / Vite) and CommonJS to `dist/cjs` (backend / Nest), via two tsc configs, with declarations. `package.json` uses an `exports` map (`types`, `import`, `require`) and `"sideEffects": false`. `zod` is a dependency.
   - Scripts: `build`, `dev` (watch both outputs), `typecheck`, `test`, `lint`.
5. **Workspace wiring**
   - Both apps depend on `"@catalog/shared": "workspace:*"` and on the same `zod` range.
   - `pnpm build` builds shared first (pnpm's topological order handles it once dependencies are declared).
   - `pnpm dev` works from a clean clone: shared is built before the apps start and then watched. Keep it simple (for example a root `predev` that builds shared, plus the shared `dev` watcher in the parallel run).
   - The backend controller/service and the frontend `App` use `StoreNameResponse` from shared instead of the inline `{ name: string }` type.
6. **ESLint** covers `packages/shared`. `pnpm lint` lints all three packages.
7. **CI**: `.github/workflows/ci.yml` on push and pull_request: checkout, `pnpm/action-setup` (version from `packageManager`), `actions/setup-node` (`node-version-file: .nvmrc`, pnpm cache), `pnpm install --frozen-lockfile`, then `format:check`, `lint`, `typecheck`, `test`, `build`.

## Contract for tests

- Shared tests live in `packages/shared/src/*.test.ts` and import from `./index`.
- The product data test lives in `apps/backend/src/data/products.data.spec.ts`, imports `ProductListSchema` from `@catalog/shared` and the data from `./products.json`.
- In the tests phase `packages/shared` does not exist yet: the expected red state is that these suites cannot resolve their imports. The test-writer creates only the test files.

## Acceptance criteria

| ID    | Criterion                                                                                                                                                                                                                                                                                                                           | Verified by  |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| AC-1  | `ProductTypeSchema` accepts the three types and rejects any other value, including different casing (`books`).                                                                                                                                                                                                                      | test         |
| AC-2  | `ProductSchema` rejects a non-positive or non-integer id, an empty name, a negative price and an invalid image URL.                                                                                                                                                                                                                 | test         |
| AC-3  | `ProductQuerySchema`: both fields optional; search is trimmed; whitespace-only search becomes `undefined`; search over 100 characters and an unknown type are rejected; an empty `type` (`?type=`) is treated as no filter; a search of 100 characters surrounded by spaces is accepted; 101 characters after trimming is rejected. | test         |
| AC-4  | `ProductIdParamSchema` coerces `"5"` to `5` and rejects `"abc"`, `"0"`, `"-1"`, `"1.5"` and `""`.                                                                                                                                                                                                                                   | test         |
| AC-5  | `AddToWishlistSchema` accepts `{ productId: 1 }` and rejects extra keys, a missing id, a string id and a non-integer id.                                                                                                                                                                                                            | test         |
| AC-6  | `ApiErrorSchema` accepts an error with and without `details` and rejects an unknown `code`.                                                                                                                                                                                                                                         | test         |
| AC-7  | The real `apps/backend/src/data/products.json` parses with `ProductListSchema`, and product ids are unique.                                                                                                                                                                                                                         | test         |
| AC-8  | The existing scaffold tests still pass; backend and frontend use `StoreNameResponse` from shared.                                                                                                                                                                                                                                   | test, review |
| AC-9  | From a clean state (no `node_modules`, no `dist`, `pnpm install --frozen-lockfile`): `format:check`, `lint`, `typecheck`, `test`, `build` are green and `pnpm test` prints no warnings.                                                                                                                                             | command      |
| AC-10 | `pnpm dev` starts all packages; `GET http://localhost:3000/api/store-name` returns `{"name":"The Tech Library"}` and `http://localhost:5173` responds.                                                                                                                                                                              | command      |
| AC-11 | `node apps/backend/dist/main` serves the same endpoint, and `apps/backend/dist` contains no spec files.                                                                                                                                                                                                                             | command      |
| AC-12 | The CI workflow runs the same commands as the root scripts, with Node from `.nvmrc` and pnpm from `packageManager`.                                                                                                                                                                                                                 | review       |

## Amendments from the audit

These amend the tasks and acceptance criteria above. Where they conflict, this section wins.

- **Product image scheme.** `ProductSchema.image` accepts only `http` and `https` URLs. AC-2 is extended: it also rejects an image URL with a non-http(s) scheme such as `javascript:alert(1)` or `ftp://example.com/a.jpg`.
- **Canonical product id.** `ProductIdParamSchema` accepts only a canonical positive integer string (digits only, no leading zero, no sign, no whitespace). AC-4 is extended: it also rejects `"0x10"`, `"1e3"`, `" 5 "`, `"+5"` and `"05"`.
- **CI permissions.** The CI job declares `permissions: contents: read`.
- **Shared typecheck and tsconfig.** The shared `typecheck` script checks both the ESM and the CJS tsconfig; `tsconfig.esm.json` extends `tsconfig.json` instead of repeating its options; the non-standard `module` field is removed from `packages/shared/package.json`.
- **Lint and format coverage.** `pnpm lint` also covers `packages/shared/scripts/*.mjs` and the config files. `format` / `format:check` cover the whole repo through `prettier .`, with a root `.prettierignore` for build output, the lockfile and coverage.
- **Safe-integer product id.** `ProductIdParamSchema` rejects values above `Number.MAX_SAFE_INTEGER`. AC-4 is extended: it also rejects `"9007199254740992"` and `"99999999999999999999"`, accepts `"9007199254740991"` (parsed to the number `9007199254740991`) and rejects `"5\n"`.
- **Image scheme, case and protocol-relative URLs.** The `ProductSchema.image` scheme check is case-insensitive, and protocol-relative URLs are rejected. AC-2 is extended: it also accepts `HTTPS://example.com/a.jpg` and rejects `//example.com/a.jpg`.
- **Verbatim logs are not formatted.** The root `.prettierignore` also excludes `PROMPTS.md` and `.claude/specs/**/audit.md`.

## Out of scope

Any feature code, new endpoints, UI changes beyond the type swap.
