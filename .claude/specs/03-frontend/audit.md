# Audit — Step 03 frontend

Date: 2026-11-30

Scope: the uncommitted diff on top of `23d0f3d test(03): frontend failing tests` (implementation of step 03), reviewed against `.claude/specs/03-frontend/plan.md`.

## Security auditor

## Security audit: step 03-frontend

Overall the step is clean: I found no blocker or major issues. Everything below is minor or a nit. Most of them are hardening for deployment, or dependency advisories that this step inherited rather than introduced.

### Findings (most severe first)

| Severity | File:line | Issue | Suggested fix |
|---|---|---|---|
| minor | pnpm-lock.yaml:3094 / apps/frontend/package.json:25 (zod 4.3.6) | `pnpm audit --prod` reports one high advisory reachable from the frontend runtime: zod <4.6.6, "Zod can exhaust memory while validating oversized constrained collections". The frontend validates every `items` array with zod through `request()`. The risk is low here because only a hostile or compromised API could send an oversized payload. The backend validates request bodies with the same zod, which matters more. This version was already in the lockfile, not introduced by this step. | Bump zod to >=4.6.6 in packages/shared, apps/frontend and apps/backend, or record it in debt.md as a dependency-hygiene item. |
| minor | apps/frontend/package.json:36 (vite 8.0.8) | vite 8.0.8 has advisories fixed in 8.1.6: `server.fs.allow` / `fs.deny` bypasses (mostly on Windows), launch-editor issues, and a low "cross origin script execution through custom middleware". These affect the dev server only. They are mitigated because `vite.config.ts:6-8` does not set `server.host`, so the server binds to localhost only. The version predates this step. Dev-only happy-dom 20.8.9 also has advisories (SSRF, host code execution through import alias), but it only runs trusted test code. | Bump vite to >=8.1.6, vitest to >=4.1.12 and happy-dom to >=21.0.4 in a dependency-maintenance step, or log them in debt.md. |
| minor | apps/frontend/index.html (whole file) | There is no Content-Security-Policy for the SPA. The backend CSP only covers API responses, as progress.md:139 notes. Product image URLs come from data and are only restricted to http(s), so the page has no defence-in-depth against injected script or unexpected connect targets. | Add a CSP for the static host or the production build, for example `default-src 'self'; connect-src <VITE_API_URL origin>; img-src https: data:; style-src 'self' 'unsafe-inline'` (emotion needs inline styles unless you use a nonce). At minimum, record it in debt.md. |
| minor | apps/frontend/src/shared/config/env.ts:4-6 | `VITE_API_URL` silently defaults to `http://localhost:3000/api` and accepts plain `http` in production builds too. A production build with the variable missing would ship pointing at localhost over cleartext, with no error. | When `import.meta.env.PROD` is true, require the variable to be set explicitly, and preferably require https. Otherwise document the build-time requirement. |
| nit | apps/frontend/src/shared/ui/ProductCard/ProductCard.tsx:46-53 | Product images load from arbitrary third-party hosts. The browser sends a Referer (the page URL, including `?search=` terms) and the user's IP to them. The shared schema (packages/shared/src/product.ts:23-26) also allows `http:` images, which gives mixed content under https. | Add `referrerPolicy="no-referrer"` to the `CardMedia` img. Consider limiting images to https in the data and schema. |
| nit | apps/frontend/src/features/catalog/SearchField.tsx:31-38 and catalog-query.ts:12 | The search box has no length limit. A `?search=` longer than 100 characters, whether typed or from a crafted link, is sent as is, and the server answers 400. The result is handled safely: a generic "Please check your input" message, and no retry because 4xx is never retried (query-client.ts:7-17). | Add `slotProps={{ htmlInput: { maxLength: 100 } }}` to the TextField and clamp the URL value in `readCatalogQuery`. |
| nit | apps/frontend/src/shared/api/http.ts:8 | `fetch` gets no AbortSignal or timeout, and the query functions do not forward React Query's `signal`. A hanging API keeps requests open indefinitely. This is a robustness issue, not an exploitable one. | Pass `signal` from the `queryFn` context through `request(..., { signal })`. |

### Checked and fine
- **Injection:** none of `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, `window.open`, `target="_blank"` or `console.*` appear in apps/frontend/src (non-test). The only `href` is the static skip link (AppLayout.tsx:26). All router links are static (`/`, `/wishlist`). `document.title` only gets static strings.
- **Untrusted response data:** every 2xx body is parsed with the shared zod schemas (http.ts:55-57; app/api.ts, features/catalog/api.ts, features/wishlist/api.ts). Error bodies are parsed with `ApiErrorSchema` (http.ts:27). Product `image` must be an http(s) URL (packages/shared/src/product.ts:23-26), so `javascript:` and `data:` sources are rejected before rendering. Names and types are rendered as React text, so they are escaped.
- **Error display:** `getUserMessage` (api-error.ts:39-44) maps error codes to fixed text and never shows the server's `message` or `details`. Unknown and 5xx errors get a generic message. ErrorBoundary.tsx shows a generic fallback with no error details. Client-made messages contain no internals.
- **URL and search-param handling:** `type` from the URL is validated against `ProductTypeSchema` (catalog-query.ts:11) and invalid values are ignored. Query strings are built with `URLSearchParams` (catalog-query.ts:19-27, features/catalog/api.ts:14-19), so they are encoded. The DELETE path takes `productId`, a zod-validated positive integer (wishlist/api.ts:23). There is no open-redirect surface.
- **Env and config:** the only `import.meta.env` read is in shared/config/env.ts:20, and it is zod-validated to http(s). The only exposed `VITE_` variable is the API URL, which is not secret. apps/frontend/.env.example has only the localhost URL. `.gitignore` ignores `.env` and `.env.*` but keeps `!.env.example`, and I confirmed with `git check-ignore` that apps/frontend/.env and .env.local are ignored.
- **vite.config.ts:** there is no dev proxy. The vendor chunk split only affects the build. Sourcemaps are not enabled. The dev server binds to localhost only. CORS is enforced by the backend with an exact origin match (apps/backend/src/app.setup.ts:15-16, origin array, not a wildcard). `fetch` uses the default `credentials: 'same-origin'`, so no cookies are sent cross-origin.
- **New dependencies:** @tanstack/react-query 5.108.4, react-router 8.5.3, @mui/icons-material 9.6.0 and @testing-library/user-event 14.6.13 are all well-known names. They resolve from the registry with sha512 integrity, with no tarball or git sources, and no `requiresBuild` or install scripts appear in pnpm-lock.yaml. They were added to package.json and the lockfile in the tests commit 23d0f3d, and this diff does not touch the lockfile.
- **Root package.json:** the only change is `engines.node` to `>=22.22.0`, which is harmless. CI (.github/workflows/ci.yml) is unchanged.

### pnpm audit summary
The full audit reports 14 vulnerable packages (1 critical, 6 high, 5 moderate, 2 low).
- **Backend:** the critical one is proxy-addr through express. Also high: multer and body-parser (through express), and fast-uri and js-yaml (through @nestjs/cli).
- **Tooling:** brace-expansion and minimatch (eslint), vite, postcss and nanoid (vitest), happy-dom, browserslist.
- **Frontend production deps:** only zod. All of these predate this step.

## Quality auditor

# Quality audit: step 03-frontend

## Summary
The implementation is in good shape. All five checks pass with no warnings, the committed tests are untouched, every AC-1..AC-15 behaviour has a passing test, and no forbidden pattern appears in the frontend source. The optimistic wishlist toggle follows the spec: cancel, snapshot, optimistic update, rollback plus notification, 409/404 treated as "already in the desired state", and one invalidation once the last mutation settles. I found one **major** issue: the search field deletes a trailing or leading space while the user is still typing. The rest are minor or nit: concurrent-mutation edge cases, a wishlist load failure that nobody sees, an outer ErrorBoundary that does almost nothing, and a few accessibility gaps.

## Checks (repo root)
- `pnpm format:check`: pass, "All matched files use Prettier code style!"
- `pnpm lint`: pass, no warnings in any workspace.
- `pnpm typecheck`: pass for shared, backend and frontend.
- `pnpm test`: pass. Shared 148/148, backend 153/153, frontend 116/116 (17 files). No stderr or act() warnings in the log.
- `pnpm build`: pass with no chunk-size warning. Chunks: index 112 kB, react 308 kB, mui 311 kB, thanks to the vendor split in `apps/frontend/vite.config.ts`.

## Test integrity
- `git diff HEAD --stat` on `*.spec.ts`, `*.test.ts(x)`, `**/test-utils/**`, `test/setup.ts` and `apps/frontend/src/shared/test-ids.ts` is empty, and `git status` shows no test file modified or deleted.
- The only deletion is `apps/frontend/src/App.tsx`. The scaffold test was already moved in 23d0f3d.
- No `.skip`, `.only` or `.todo`. Vitest config is unchanged.

## Findings

| Severity | File:line | Issue | Suggested fix |
|---|---|---|---|
| major | apps/frontend/src/features/catalog/SearchField.tsx:18-21 | The draft is resynced whenever `committed !== value`, and that is also true after the field's own debounced commit. The commit sends the trimmed text, so the URL gets `"clean"`, `value` changes, and the draft `"clean "` is overwritten with `"clean"`. The user's space disappears mid-typing; leading spaces go the same way. Typing "clean code" with a ~300 ms pause after the space produces "cleancode". The comment ("without touching what is being typed") says the opposite. No test covers it. | Only reset the draft for a real external change, e.g. `if (committed !== value) { setCommitted(value); if (draft.trim() !== value) setDraft(value); }`. Add a test in the fix phase only if the tests phase is reopened. |
| minor | apps/frontend/src/features/wishlist/use-wishlist.ts:55-69 | Concurrent mutations: (a) rollback restores the whole-list snapshot from `onMutate`, which also wipes the optimistic change of another mutation still in flight, so that toggle flickers back until the final refetch. (b) Two rapid toggles on the same product send POST and DELETE in parallel; if they arrive out of order, the DELETE returns 404 `NOT_IN_WISHLIST` (no rollback) and then the POST succeeds, so the user's final intent is lost. The final invalidation corrects the UI to show the item still in the wishlist, but the server state is not what the user asked for. `decisions.md` acknowledges the clobbering but not the ordering problem. | Add `scope: { id: 'wishlist' }` to `useMutation` (supported in the installed @tanstack/query-core 5.108.4) so wishlist mutations run one at a time. Alternatively, roll back only the affected item instead of restoring the snapshot. |
| minor | apps/frontend/src/features/wishlist/use-wishlist.ts:59 and :24-29 | `cancelQueries` only runs in `onMutate`. A later background refetch while a mutation is in flight (window focus, or a remount after the 30 s `staleTime`) can overwrite the optimistic state with server data that predates the mutation. Separately, `queryFn` does not forward `signal`, so cancelling never aborts the HTTP request. | Pass `signal` through `fetchWishlist`/`request` (`queryFn: ({ signal }) => fetchWishlist({ signal })`). Optionally skip or ignore wishlist refetches while `isMutating({ mutationKey })` > 0. |
| minor | apps/frontend/src/app/AppLayout.tsx:50-51; apps/frontend/src/features/wishlist/WishlistProductGrid.tsx:11 | If `GET /wishlist` fails on the catalog page, nothing tells the user. The header says "Wishlist, 0 items" and every toggle shows unpressed. Clicking a toggle for an item that is already in the wishlist then gets a 409 that is deliberately not shown. CLAUDE.md says errors never fail silently. | When the wishlist query errors, label the link "Wishlist" with no count (hide the badge), and/or `notify` once with `getUserMessage`. |
| minor | apps/frontend/src/app/App.tsx:22-24; apps/frontend/src/app/routes.tsx:9-10 | The outer `ErrorBoundary` around `RouterProvider` almost never fires. Data routers wrap the route tree in their own default error boundary, so a render error in `AppLayout`/`StoreHeader` shows React Router's "Unexpected Application Error!" instead of the app's fallback. `progress.md` (Deviations) claims this outer boundary protects the layout. | Add `errorElement` (or `ErrorBoundary`) to the root route that renders the same fallback, and drop or keep the outer wrapper. |
| minor | apps/frontend/src/app/ErrorBoundary.tsx:20-22 | No `componentDidCatch`, so the app has no logging or reporting hook of its own. Only React's default `console.error` records the error. | Add `componentDidCatch(error, info)` that reports through a small logger. |
| minor | apps/frontend/src/app/ErrorBoundary.tsx:28 | When a page crashes, its `h1` goes with it. The fallback title is an `h2` and the header has no `h1` (store name is a `p`), so the page has no `h1` and the heading order is broken. | Render the fallback title as `h1` (or accept a heading-level prop). |
| minor | apps/frontend/src/shared/ui/LoadingGrid/LoadingGrid.tsx:20-27 | `role="status"` with only an `aria-label` and `aria-hidden` content. Live regions announce their content, not their name, so many screen readers will say nothing for "Loading products". | Put a visually hidden text node with `label` inside the status region (e.g. a `Box` with MUI's `visuallyHidden` from `@mui/utils`) instead of relying on `aria-label`. |
| minor | apps/frontend/src/features/wishlist/WishlistPage.tsx:41 + WishlistProductGrid | Removing an item on `/wishlist` unmounts the focused toggle, so keyboard and screen-reader focus falls to `body`. | After removal, move focus to the next card's toggle or to the `h1`, or announce the removal. |
| minor | apps/frontend/src/features/catalog/SearchField.tsx:31-38; catalog-query.ts:12 | Search length is not capped at the backend limit of 100. Typing more than 100 chars, or opening `/?search=<101 chars>`, shows the page-level "Please check your input and try again." with a "Try again" that can never succeed. | Set `slotProps={{ htmlInput: { maxLength: 100 } }}` and clamp or ignore longer values in `readCatalogQuery`, reusing the limit from the shared schema rather than a new literal. |
| minor | tests (tests phase, not this phase's fault) | No tests for: notification queueing (two notifications, shown one after another), the `ProductCard` image fallback, `EmptyState`/`ErrorState`/`LoadingGrid`/`ProductGrid` (the skill checklist expects `ComponentName.test.tsx`), or whitespace in search. | Cover these when the tests phase is reopened. |
| nit | apps/frontend/src/shared/api/http.ts:9 | The original `fetch` error is thrown away when it is mapped to `NETWORK_ERROR`. | Let `ApiErrorInit` accept `cause` and pass it to `super(message, { cause })`. |
| nit | apps/frontend/src/shared/config/env.ts:4-6 | `VITE_API_URL=` (empty) throws instead of using the default. A trailing slash in the URL produces `//products`. | Preprocess empty string to `undefined`; strip a trailing `/`. |
| nit | apps/frontend/src/features/catalog/SearchField.tsx:37 | `minWidth: { sm: 280 }` is a magic px value (the skill says to use theme tokens). | Use a named constant or `theme.spacing(35)`. |
| nit | apps/frontend/src/shared/ui/WishlistToggleButton/WishlistToggleButton.tsx:26 | The "in wishlist" state uses the `error` palette colour, which means error elsewhere in the UI. | Use `secondary`/`primary`, or a theme variant. |
| nit | apps/frontend/src/features/catalog/CatalogPage.test.tsx:212 | `expect(performance.now() - typedAt).toBeGreaterThanOrEqual(250)` uses real timers. It is only a lower bound, so flakiness risk is low, but it still depends on timing. | Acceptable; it is documented in decisions.md. |

## Checked and fine
- **MUI v9:**
  - No system props, no `<Grid item>`/`GridLegacy`, no `InputProps`/`inputProps`/`InputLabelProps`/`componentsProps`/`components=`/`TransitionComponent`/`PaperProps`/`paragraph`, no `@emotion` imports in source.
  - Grid uses `size`. Snackbar uses `slotProps.transition`. `nativeButton={false}` is on every Button rendered as a `NavLink`/`Link`.
  - `createTheme({ cssVariables: true })`, path imports, styling only through `sx`.
- **Types and standards:**
  - No `any`, `@ts-ignore`, `as unknown as` or `console.*`. The only `!` is the root element in `main.tsx`.
  - Named exports only. Contract types come from `@catalog/shared`, and `CatalogQuery` is typed explicitly as the spec requires.
  - The empty `catch` blocks in `http.ts` turn the failure into an `ApiError` or fall back to `undefined` on purpose; nothing is silently lost.
- **HTTP layer:** non-2xx body parsed with `ApiErrorSchema`, with an `INTERNAL_ERROR` + status fallback. A 2xx body that is not JSON or fails the schema gives `INVALID_RESPONSE`. `getUserMessage` never returns the server's message.
- **QueryClient defaults:** no retry on 4xx, one retry otherwise, `staleTime` 30 s, mutations do not retry. Created per `App` instance.
- **Optimistic flow:**
  - `mutationKey: ['wishlist']`; cancel, snapshot, update, rollback plus notify.
  - 409 on add and 404 `NOT_IN_WISHLIST` on remove: no rollback and no notification. 404 `PRODUCT_NOT_FOUND`: rollback with "no longer available".
  - `isMutating === 1` in `onSettled` gives a single invalidation, and `mutate` is fire-and-forget, so there are no unhandled rejections.
  - The cache key `['wishlist']` is the same in the header, the catalog and the wishlist page. Product queries use `['products', { type, search }]` with `keepPreviousData`.
- **Catalog:** filters live in the URL; an invalid `type` is ignored; search is debounced 300 ms with `replace: true`; "Clear filters" also resets the draft; the count sits in a polite live region that exists before data arrives.
- **Accessibility:**
  - Skip link to a focusable `main`; `header` (AppBar), `nav aria-label="Main"`, `main` landmarks; one `h1` per page with `h2` card titles.
  - Wishlist link named with the count; `aria-pressed` and `aria-label` naming the product on the toggles; the ToggleButtonGroup is labelled.
  - Images have `alt`, a 4:3 ratio, `loading="lazy"`, and a `role="img"` fallback. Errors use Alert/Snackbar (`role="alert"`). Default MUI focus rings are kept.
- **Spec files:** `progress.md`, `decisions.md` and `debt.md` are updated; the engines amendment is recorded in plan and decisions.

## Architecture auditor

## Architecture audit: step 03-frontend

### Summary
Step 03 meets the spec and is structured well. Every AC that tests can verify passes. Shared contracts are used through `z.infer` and the shared schemas, and both `ApiError` handling and error-message mapping each live in one place. I found no blocker or major findings. The remaining issues are all minor or nit: an undeclared cross-feature import, two hand-written copies of the `ProductQuery` shape, a misleading rationale for the outer ErrorBoundary, and some step files that are out of date.

Checks I ran from the repo root: `pnpm format:check` green, `pnpm lint` green, `pnpm typecheck` green, and `pnpm --filter frontend test` with 17 files and 116 tests passing. I did not run `pnpm build` or `pnpm dev`, because they write or start processes and this audit is read-only. For those I rely on `progress.md`. `git status` shows no test, test-utils or test-ids file modified.

### Acceptance criteria

| AC | Status | Verified by |
|---|---|---|
| AC-1 | Met | `src/shared/config/env.ts` (`z.url({ protocol: /^https?$/ })`, default, error lists `VITE_API_URL: …`); `shared/config/env.test.ts` passes |
| AC-2 | Met | `src/shared/api/http.ts` (send → NETWORK_ERROR, toApiError → ApiErrorSchema or INTERNAL_ERROR, schema failure → INVALID_RESPONSE, requestNoContent); `shared/api/http.test.ts` passes |
| AC-3 | Met | `src/shared/api/api-error.ts:30-44` (fixed map, generic fallback, server message never returned); `api-error.test.ts` passes |
| AC-4 | Met | `src/app/AppLayout.tsx` (skip link → `#main-content`, `main` with `tabIndex=-1`, `Product Library` fallback, nav `aria-label="Main"`, `wishlistLinkLabel`); `AppLayout.test.tsx` and `App.test.tsx` pass |
| AC-5 | Met | `ProductCard.tsx` (article, h2, Chip, PriceTag, img alt/lazy/4:3), `ProductGrid.tsx` (ul/li); `CatalogPage.test.tsx` and `ProductCard.test.tsx` pass |
| AC-6 | Met | `catalog-query.ts` (unknown type dropped), `ProductTypeFilter.tsx`, `SearchField.tsx` (300 ms, `replace: true`), `CatalogPage.tsx:81-85` (key `['products',{type,search}]`, `keepPreviousData`); tests pass |
| AC-7 | Met | `CatalogResults` in `CatalogPage.tsx:34-59`, live region at `:100-102`; tests pass |
| AC-8 | Met | `WishlistToggleButton.tsx` (aria-label, aria-pressed, Tooltip); tests pass |
| AC-9 | Met | `use-wishlist.ts:55-70` (cancel, snapshot, set, rollback + notify, ALREADY_IN_WISHLIST skipped); `use-wishlist.test.tsx` and `CatalogPage.test.tsx` pass |
| AC-10 | Met | Same code path with `NOT_IN_WISHLIST`; tests pass |
| AC-11 | Met | `use-wishlist.ts:71-77` (`isMutating({mutationKey}) === 1` → invalidate); test passes |
| AC-12 | Met | `WishlistPage.tsx`; `WishlistPage.test.tsx` passes |
| AC-13 | Met | `NotFoundPage.tsx` under the `*` route inside the layout; `routes.test.tsx` passes |
| AC-14 | Met | `useDocumentTitle` used in all three pages; `routes.test.tsx` passes |
| AC-15 | Met | `ErrorBoundary.tsx`, wrapped around `Outlet` with `key={pathname}`; `ErrorBoundary.test.tsx` passes |
| AC-16 | Met (review) | Code review: `nativeButton={false}` on link-Buttons, Grid `size`, `slotProps.transition`, `cssVariables: true`, one h1 per page, h2 for cards, landmarks (header/nav/main), skip link visible on focus, alt text on images and the fallback, `aria-live` count. Only nits remain (see below). |
| AC-17 | Partial (by report) | I verified format, lint, typecheck and tests. Build and dev rely on `progress.md`: build reportedly green with no warnings, and dev was checked with curl only. The UI was never checked in a browser against the real backend. |
| Task 8 / Amendment | Met | No `as unknown as`, `any`, `@ts-ignore` or extra non-null assertions in production code; the only `!` is the root element in `main.tsx`. Root `engines.node` is `>=22.22.0`. |

### Findings

| Severity | File:line | Issue | Suggested fix |
|---|---|---|---|
| minor | apps/frontend/src/features/catalog/CatalogPage.tsx:11 | The catalog feature imports straight into a wishlist internal: `import { WishlistProductGrid } from '../wishlist/WishlistProductGrid'`. `AppLayout.tsx:12` likewise imports `../features/wishlist/use-wishlist` directly. CLAUDE.md says features must not reach into each other's internals, and the spec does not allow catalog→wishlist. It is recorded only in `decisions.md`, under the misleading heading "Shared dependency on features". It is not listed as a deviation in `progress.md`. | Add `features/wishlist/index.ts` as the public API (`WishlistProductGrid`, `useWishlist`, `useWishlistIds`, `useWishlistToggle`) and import only through it. Retitle the decision "Catalog depends on wishlist's public API" and add a deviation entry in `progress.md`. |
| minor | apps/frontend/src/features/catalog/api.ts:8-11 and catalog-query.ts:4-7 | Two identical hand-written interfaces, `ProductFilter` and `CatalogQuery`, both `{ type?: ProductType; search?: string }`. Their shape is the same as shared `ProductQuery` (the `z.infer` output of `ProductQuerySchema`). Task 8 forbids only `z.input`. The request type duplicates a contract type, and the two copies duplicate each other. | Type `fetchProducts(query: ProductQuery)` from `@catalog/shared`. Keep a single `CatalogQuery`, either defined as `ProductQuery` or the explicit URL type, and have `fetchProducts` reuse it. |
| minor | apps/frontend/src/app/App.tsx:22-24; progress.md "Deviations" (ErrorBoundary also wraps RouterProvider) | The rationale is inaccurate. With a data router, render errors in route elements, including `AppLayout`, are caught by React Router's own route error boundary. That boundary shows its default "Unexpected Application Error!" screen, so the outer `ErrorBoundary` never sees layout errors. | Add `errorElement` (or `ErrorBoundary`) to the root route in `routes.tsx` that renders the same "Something went wrong / Reload" UI. The outer boundary can then be dropped or kept with a corrected rationale. |
| minor | apps/frontend/src/features/catalog/SearchField.tsx:31-38 | The field has no length limit. The backend rejects searches over 100 characters with `VALIDATION_ERROR`, so the page shows a page-level ErrorState whose "Try again" repeats the same failing request. The limit `100` is a literal inside the shared schema and is not exported. | Export a `SEARCH_MAX_LENGTH` constant from `packages/shared` and use it in both the schema and `slotProps.htmlInput.maxLength`. Alternatively, record it in `debt.md`. |
| minor | .claude/specs/03-frontend/debt.md; .claude/specs/01-foundation/debt.md:5,9,10 | `debt.md` for step 03 has no open items, although the in-browser dev verification was not done (`progress.md`) and the search-length gap exists. Three step-01 debt items this step resolves are still listed as open in 01-foundation: the `as unknown as` test, `App.tsx` not checking `res.ok` and not using the schema, and the `ProductQuery` input type. | Add the open items to step-03 `debt.md`. Mark the three step-01 items as resolved, with a pointer to step 03. |
| nit | apps/frontend/src/shared/ui/LoadingGrid/LoadingGrid.tsx:6 | Imports `GRID_ITEM_SIZE` and `GRID_SPACING` from `../ProductGrid/ProductGrid`, bypassing that component's `index.ts`. | Export the constants from `ProductGrid/index.ts`, or move them to `shared/ui/grid-layout.ts`. |
| nit | apps/frontend/src/shared/hooks/use-document-title.ts | `shared/hooks/` is a new shared folder not listed in CLAUDE.md's frontend structure (api, ui, config, notifications, test-utils), and it is not recorded as a decision. | Record it in `decisions.md`, or note it in the CLAUDE.md architecture line. |
| nit | apps/frontend/src/app/ErrorBoundary.tsx:28 | The fallback renders an `h2` with no page `h1`, so the heading order is broken in the crash state. | Render the fallback title as `h1` when it replaces a whole page, or accept and document. |
| nit | apps/frontend/vite.config.ts:9-23 | The vendor chunk split is outside the spec. It is justified in `progress.md`, citing the no-warnings rule in the definition of done, which is acceptable. | No change needed; already documented. |

### Checked and found fine
- **Contract.** Every response is validated with a shared schema (`StoreNameResponseSchema`, `ProductsResponseSchema`, `WishlistResponseSchema`, `WishlistItemResponseSchema`, `ApiErrorSchema`). Error bodies are parsed with `ApiErrorSchema`, and `details` is typed from shared via `ApiErrorBody['details']`. `ErrorCode` comes from shared, and only the two spec-defined client codes are added. Paths and methods match the CLAUDE.md table.
- **Dependency direction.** Nothing under `shared/` imports from `features/` or `app/`. `app/` imports features (allowed). `packages/shared` is untouched.
- **Single sources of truth.** Env is read once (`env.ts`; `http.ts` is the only consumer). User messages live only in `api-error.ts`. `WISHLIST_KEY` is one constant, used for both the query and mutation keys. Product type options come from `ProductTypeSchema.options`. QueryClient defaults live in `app/query-client.ts` and match the spec (4xx no retry, one retry otherwise, 30 s staleTime, mutations no retry).
- **Structure.** `app/` (App, AppLayout, routes, theme, ErrorBoundary, NotFoundPage, api, query-client), `features/catalog` and `features/wishlist`, and the `shared/{api,config,notifications,ui}` barrels with the exports the spec requires all match. `main.tsx` renders `app/App` and the scaffold `src/App.tsx` is removed.
- **Scope.** No new dependencies beyond the spec. Root `engines` matches the amendment. Nothing from the out-of-scope list was added.
- **Step files.** `progress.md` claims about files, deviations and check results match the code and my check runs, apart from the items above. `decisions.md` covers the non-obvious choices. `PROMPTS.md` is append-only.
- **Evolvability.** Pagination can be added on the products query key and response. The fetchers are isolated per feature, and query keys are centralised enough to add a user scope to the wishlist later. I found no speculative abstractions.

## Merged findings

Duplicates are combined; when auditors disagreed on severity the higher one is kept. Axis: Sec = security, Qual = quality, Arch = architecture.

| # | Severity | Axis | File:line | Issue | Suggested fix |
| --- | --- | --- | --- | --- | --- |
| 1 | major | Qual | apps/frontend/src/features/catalog/SearchField.tsx:18-21 | After the field's own debounced commit, the draft is resynced to the trimmed URL value, so leading and trailing spaces disappear while the user types ("clean code" with a pause after the space becomes "cleancode"). The comment claims the opposite, and no test covers it. | Reset the draft only on a real external change (`if (draft.trim() !== value) setDraft(value)`). A test needs the tests phase reopened. |
| 2 | minor | Qual, Arch, Sec | apps/frontend/src/features/catalog/SearchField.tsx:31-38; catalog-query.ts:12 | Search is not capped at the backend limit of 100. A long input or `?search=` link shows a page-level error whose "Try again" can never succeed. The 100 limit is a literal inside the shared schema. | Export `SEARCH_MAX_LENGTH` from `packages/shared`, use it in the schema and in `slotProps.htmlInput.maxLength`, and clamp or ignore longer values in `readCatalogQuery`. |
| 3 | minor | Qual, Arch | apps/frontend/src/app/App.tsx:22-24; routes.tsx:9-10; progress.md Deviations | The outer `ErrorBoundary` around `RouterProvider` never catches layout errors. The data router's own boundary catches them and shows "Unexpected Application Error!". The rationale in progress.md is therefore wrong. | Add `errorElement`/`ErrorBoundary` with the app fallback to the root route. Drop the outer wrapper or correct its rationale. |
| 4 | minor | Qual | apps/frontend/src/features/wishlist/use-wishlist.ts:55-69 | Concurrent mutations: (a) a whole-list snapshot rollback wipes another in-flight optimistic change; (b) a rapid POST/DELETE on the same product can arrive out of order, so the user's final intent is lost on the server. | Add `scope: { id: 'wishlist' }` to serialize the mutations, or roll back only the affected item. |
| 5 | minor | Qual, Sec | apps/frontend/src/features/wishlist/use-wishlist.ts:24-29,59; shared/api/http.ts:8 | React Query's `signal` is not forwarded to `fetch`, so cancelling does not abort requests and there is no timeout. A background refetch during a mutation can overwrite the optimistic state. | Pass `signal` through `request(..., { signal })` from every `queryFn`. Optionally ignore wishlist refetches while a wishlist mutation is pending. |
| 6 | minor | Qual | apps/frontend/src/app/AppLayout.tsx:50-51; features/wishlist/WishlistProductGrid.tsx:11 | A failed `GET /wishlist` on the catalog page fails silently: the header shows "0 items", toggles show unpressed, and the resulting 409s are hidden. | On wishlist query error, hide the count and/or notify once with `getUserMessage`. |
| 7 | minor | Qual, Arch | apps/frontend/src/app/ErrorBoundary.tsx:28 | The crash fallback title is an `h2`, and the page's `h1` is gone, so the heading order is broken. | Render the fallback title as `h1`, or take a heading-level prop. |
| 8 | minor | Qual | apps/frontend/src/app/ErrorBoundary.tsx:20-22 | There is no `componentDidCatch`, so the app has no logging or reporting hook. | Add `componentDidCatch` that reports through a small logger. |
| 9 | minor | Qual | apps/frontend/src/shared/ui/LoadingGrid/LoadingGrid.tsx:20-27 | `role="status"` has only an `aria-label` and hidden content, so screen readers may announce nothing. | Put visually hidden label text inside the status region. |
| 10 | minor | Qual | apps/frontend/src/features/wishlist/WishlistPage.tsx:41 | Removing an item on `/wishlist` unmounts the focused toggle, and focus is lost to `body`. | Move focus to the next toggle or the `h1`, or announce the removal. |
| 11 | minor | Arch | apps/frontend/src/features/catalog/CatalogPage.tsx:11; app/AppLayout.tsx:12 | Catalog and app import wishlist internals directly. This is not allowed by the spec, sits under a misleading decision heading, and is not listed as a deviation. | Add `features/wishlist/index.ts` as the public API and import through it. Retitle the decision and add a deviation in progress.md. |
| 12 | minor | Arch | apps/frontend/src/features/catalog/api.ts:8-11; catalog-query.ts:4-7 | `ProductFilter` and `CatalogQuery` are identical hand-written copies of shared `ProductQuery`. | Use `ProductQuery` from `@catalog/shared` (or a single `CatalogQuery`) in both places. |
| 13 | minor | Arch | .claude/specs/03-frontend/debt.md; .claude/specs/01-foundation/debt.md:5,9,10 | The step-03 debt list is empty, despite the missing in-browser dev verification and the search-length gap. Three step-01 items resolved here are still open. | Add the open items to the step-03 debt list. Mark the step-01 items resolved, with a pointer to step 03. |
| 14 | minor | Arch | AC-17 (progress.md) | The definition of done is partially verified: `pnpm dev` was checked with curl only, and the UI was never loaded in a browser against the real backend. | Verify in a browser, or record it in debt.md. |
| 15 | minor | Sec | apps/frontend/src/shared/config/env.ts:4-6 | `VITE_API_URL` silently defaults to `http://localhost:3000/api` in production builds and accepts `http`. An empty value throws, and a trailing slash yields `//products` (Qual nit). | In PROD, require the variable explicitly and preferably https. Treat empty as unset and strip a trailing `/`. |
| 16 | minor | Sec | apps/frontend/index.html | The SPA has no Content-Security-Policy. | Add a CSP at the static host or the build, or record it in debt.md. |
| 17 | minor | Sec | pnpm-lock.yaml:3094; apps/frontend/package.json:25 | zod 4.3.6 has a high advisory (memory exhaustion on oversized constrained collections), fixed in 4.6.6. This predates the step. | Bump zod to >=4.6.6 across workspaces, or record it in debt.md. |
| 18 | minor | Sec | apps/frontend/package.json:36 | Dev-only advisories in vite 8.0.8, vitest and happy-dom 20.8.9. They are mitigated because the dev server binds to localhost, and they predate the step. | Bump vite >=8.1.6, vitest >=4.1.12 and happy-dom >=21.0.4 in a maintenance step, or record them in debt.md. |
| 19 | minor | Qual | tests (tests phase) | No tests for: notification queueing, the `ProductCard` image fallback, `EmptyState`/`ErrorState`/`LoadingGrid`/`ProductGrid`, or whitespace in search. | Cover these if the tests phase is reopened. |
| 20 | nit | Sec | apps/frontend/src/shared/ui/ProductCard/ProductCard.tsx:46-53 | Third-party images receive a Referer that includes search terms, and the schema allows `http:` images (mixed content). | Add `referrerPolicy="no-referrer"`, and consider https-only images. |
| 21 | nit | Qual | apps/frontend/src/shared/api/http.ts:9 | The original `fetch` error is discarded when it is mapped to `NETWORK_ERROR`. | Pass it as `cause`. |
| 22 | nit | Qual | apps/frontend/src/features/catalog/SearchField.tsx:37 | `minWidth: { sm: 280 }` is a magic px value. | Use a named constant or `theme.spacing`. |
| 23 | nit | Qual | apps/frontend/src/shared/ui/WishlistToggleButton/WishlistToggleButton.tsx:26 | The "in wishlist" state uses the `error` palette colour. | Use `primary`/`secondary` or a theme variant. |
| 24 | nit | Qual | apps/frontend/src/features/catalog/CatalogPage.test.tsx:212 | The debounce assertion uses real timers (lower bound only). | Acceptable; already documented in decisions.md. |
| 25 | nit | Arch | apps/frontend/src/shared/ui/LoadingGrid/LoadingGrid.tsx:6 | Imports grid constants from `../ProductGrid/ProductGrid`, bypassing its `index.ts`. | Export the constants via `index.ts` or move them to a shared layout module. |
| 26 | nit | Arch | apps/frontend/src/shared/hooks/use-document-title.ts | `shared/hooks/` is a new folder that is not in the documented structure or in decisions.md. | Record it in decisions.md. |
| 27 | nit | Arch | apps/frontend/vite.config.ts:9-23 | The vendor chunk split is outside the spec but justified in progress.md. | No change needed. |

## Verdict

Ready to commit: **no**. One major finding (#1, the search field strips whitespace while the user types) must be fixed first. There are no blockers.

## Final check

Date: 2026-11-30. Scope: the uncommitted diff of the audit-fix implementation (AC-18 to AC-27 and the non-behavioural fixes). The quality-auditor and security-auditor ran in parallel; their reports follow verbatim.

### Quality auditor

#### Quality audit: step 03-frontend, audit fixes (uncommitted diff only)

The diff is ready to commit. All five checks pass, the tests are untouched, and I found no blocker or major issues. There are 2 minor findings and 5 nits.

##### Checks (repo root)

- `pnpm format:check`: pass. "All matched files use Prettier code style!"
- `pnpm lint`: pass in shared, backend, frontend and the root config, with no warnings.
- `pnpm typecheck`: pass in all three workspaces.
- `pnpm test`: pass. shared 150/150, backend 153/153, frontend 148/148, with no stderr or React warnings in the output.
- `pnpm build`: pass. shared, backend (nest) and frontend (vite, 901 modules) all build with no warnings.

##### Test integrity

- `git diff HEAD --stat` on spec/test files, `test-utils`, `test/setup.ts` and `shared/test-ids.ts` shows no changes.
- The only untracked files are `ErrorFallback.tsx` and `features/wishlist/index.ts`, both production code.
- No `.skip`, `.only` or `.todo`, and no test config changes.

##### Amendments

- **AC-18 to AC-27:** all implemented, and their tests pass.
- **Non-behavioural fixes:** all present.
  - `reportError` in `componentDidCatch` is the only `console.error`.
  - The wishlist feature has its public entry point at `features/wishlist/index.ts`. Production code (`CatalogPage`, `AppLayout`, `routes`) imports only from it; tests still mock `wishlist/api`, which is fine.
  - Catalog uses the shared `ProductQuery` type.
  - `zod` is `^4.6.6` in all three packages and resolves to 4.6.7.
  - `referrerPolicy="no-referrer"` is on product images.
  - `NETWORK_ERROR` keeps the original error as `cause`.
  - `theme.spacing(35)` replaces the hard-coded 280px.
  - The grid constants are exported from `ProductGrid/index.ts`.
  - `shared/hooks/` is recorded in `decisions.md`.

##### Correctness review (key areas)

- **`use-wishlist.ts`:** `scope` makes only `mutationFn` run one at a time; `onMutate` still applies at once, as `decisions.md` notes. The per-product rollback is correct in every interleaving I traced: add/remove, remove/add, either one failing, and 409/404 treated as "already done". The `isMutating === 1` refetch guard is intact. There is one edge in the index handling (minor finding below).
- **`AppLayout`:** each failure is notified once, keyed on the error object, and `/wishlist` stays quiet. When the load fails, the badge and the `aria-label` are left out, so the link's accessible name is "Wishlist".
- **`http.ts`:** a cancelled request rethrows the original error, so React Query handles it as a cancellation. Signals are passed through `fetchStoreName`, `fetchProducts` and `fetchWishlist`.
- **`env.ts`:** an empty value counts as unset; a missing value in production throws and names `VITE_API_URL`; the dev default is still there.
- **`SearchField` / `catalog-query`:** the draft keeps the spaces the user typed while the commit is trimmed. "Clear filters" still resets the field. `maxLength` comes from the shared constant, and the URL value is clamped after trimming.
- **MUI v9:** no removed APIs and no `@emotion` imports; `slotProps.htmlInput` is used correctly.
- **Types and errors:** no `any`, `@ts-ignore`, `as unknown as` or `!`; no swallowed errors.

##### Findings

| Severity | File:line | Issue | Suggested fix |
| --- | --- | --- | --- |
| minor | apps/frontend/src/shared/ui/LoadingGrid/LoadingGrid.tsx:12-22 | The hand-written `visuallyHidden` object is passed to `sx`, where plain numbers are converted: `width: 1` / `height: 1` become `100%` and `margin: -1` becomes `theme.spacing(-1)` = `-8px`, not 1px / -1px. `clip` still hides it, so it looks right, but it is a 100%-sized absolute box with a -8px margin. That can affect overflow and is not the intended pattern. | Use string values (`'1px'`, `'-1px'`), or import the ready-made `visuallyHidden` from `@mui/utils` (needs a dependency justification) and pass it as `style`/`sx`. |
| minor | apps/frontend/src/features/wishlist/use-wishlist.ts:64,77 | `findIndex` returns `-1` if the product is no longer in the cache when `onMutate` runs. This can happen with two quick remove clicks while `await cancelQueries` is pending: the second removal then gets index -1, and if it fails with a non-404 error, `Math.min(-1, n)` = -1, so `others.slice(0, -1)` puts the product before the last item, not at the end. The final refetch corrects it. | Return `index: -1` as "unknown" and handle it: `const index = context && context.index >= 0 ? Math.min(context.index, others.length) : others.length;` |
| nit | apps/frontend/src/app/AppLayout.tsx:52-63 | On `/wishlist` the ref is not updated, so a failure seen inline there produces a snackbar later, when the user moves to another page. Also, each failed refetch-on-focus creates a new error object and notifies again. Both are defensible and the second is documented, but the first is not covered in `decisions.md`. | Note it in `decisions.md`, or set `notified.current = error` even when on `/wishlist`. |
| nit | apps/frontend/src/shared/ui/LoadingGrid/LoadingGrid.tsx:35,39-41 | The `role="status"` region has both `aria-label={label}` and hidden text with the same label, so some screen readers may announce "Loading products" twice. | Keep the hidden text (AC-24 requires it) and drop `aria-label`, or confirm the test pins both. |
| nit | apps/frontend/src/app/ErrorBoundary.tsx:13 | The module-level `reportError` shadows the browser's global `window.reportError`, which a reader may confuse with the built-in. | Rename it, e.g. `logRenderError`. |
| nit | apps/frontend/src/shared/config/env.ts:8 | `/\/$/` strips only one trailing slash, so `.../api//` keeps one. | Use `/\/+$/`. |
| nit | pnpm-lock.yaml:4737 | `zod@4.3.6` is still in the lockfile, pulled only by `eslint-plugin-react-hooks` (via `zod-validation-error`), a dev-only lint tool. The amendment is met for project packages. | Record it in `debt.md` with the other dev-only advisories, or add a `pnpm.overrides` entry. |

##### Verdict

Ready to commit: no blocker or major findings. The `LoadingGrid` sx fix and the `-1` index guard are quick and worth doing first, but neither blocks.

### Security auditor

#### Security audit: 03-frontend audit fixes (uncommitted diff only)

##### Findings

| Severity | File:line | Issue | Suggested fix |
| --- | --- | --- | --- |
| minor | pnpm-lock.yaml (backend importer; not changed in this diff) | `pnpm audit --prod` still reports 13 production advisories, all in the backend through `@nestjs/platform-express` → express / multer: proxy-addr <2.0.8 (critical), multer <2.5.0 (high), body-parser <2.4.0 (high), qs <6.16.1 (moderate). They existed before this step and the earlier audit.md mentions them, but they are not in any `debt.md`. Actual risk is low: there is no `trust proxy` setting in apps/backend/src, there are no upload routes, and JSON bodies are small. | Add them to debt.md as a dependency-hygiene follow-up (bump `@nestjs/platform-express` / add pnpm `overrides` for proxy-addr, multer, body-parser, qs). This is not part of step 03's scope. |
| nit | apps/frontend/src/shared/api/http.ts:21-27, 58-59 | The abort check is only in `send()`. If the request is aborted while `response.json()` is still reading the body, `readJson` swallows the AbortError and `request()` throws `INVALID_RESPONSE`. React Query throws away the results of cancelled queries, so the user sees nothing today. Still, the error is classified wrongly. | In `readJson`, rethrow when the error is an `AbortError` (or check `init?.signal?.aborted` in `request()` before `invalidResponse`). |
| nit | pnpm-lock.yaml:4738 | `zod@4.3.6` is still in the lockfile, but only as a dependency of `eslint-plugin-react-hooks`, which is dev-only. It is not reachable at runtime. | None needed. It goes away when eslint-plugin-react-hooks updates. |

No blocker or major findings.

##### Specific checks

- **Zod upgrade:** `^4.6.6` is set in apps/backend, apps/frontend and packages/shared package.json. All three importers in the lockfile resolve `zod@4.6.7` from the npm registry with an integrity hash. `pnpm audit --prod` no longer reports zod. No new dependencies or install scripts.
- **What errors show the user:**
  - `ErrorFallback.tsx` shows only fixed text and a Reload button.
  - `reportError` sends the error and component stack to `console.error` in the user's own browser only. The UI never shows them.
  - `ApiError.cause` is stored but never read: `getUserMessage` maps by `code` to fixed strings, and the snackbar text (`NotificationsProvider.tsx:61`) comes only from `getUserMessage`. A grep for `.message`/`.cause` in non-test frontend code finds no other place that renders them.
  - The route-level `errorElement` reuses the same generic fallback.
- **Env:** `import.meta.env` is read only in `shared/config/env.ts:30`. `VITE_API_URL` is still zod-validated as an http(s) URL. An empty value counts as unset. In production, an unset value now fails loudly instead of silently defaulting to localhost, which is an improvement. The trailing slash is stripped. The parse error names the variable without echoing a secret, and the variable is not secret anyway. No `.env` files are added or tracked.
- **Search length limit:** `SEARCH_MAX_LENGTH = 100` is defined once in `packages/shared/src/catalog.ts:6`. The backend schema uses it (`.max(SEARCH_MAX_LENGTH, …)`), and so do the frontend `maxLength` (SearchField.tsx:39) and the URL value clamp (catalog-query.ts:10). The server stays the authority. The client clamp only avoids sending a request that would get a 400.
- **Image `referrerPolicy`:** `referrerPolicy="no-referrer"` is set on the product image (ProductCard.tsx:51). Image URLs are still restricted to http(s) by the shared schema.
- **Abort signals:** React Query's `signal` is passed through to `fetch` for store-name, products and wishlist. An aborted fetch rethrows the native error, so the user is not told about a network failure. See the nit above for the body-read case.
- **Injection:** there is no `dangerouslySetInnerHTML`, `eval`, `new Function` or `target="_blank"`. Query strings are still built with `URLSearchParams`. The wishlist mutation changes (`scope`, rollback for a single product) only touch client-side cache state.

##### Verdict

**Ready to commit from a security standpoint.** There are no blocker or major findings in the uncommitted diff. I'd recommend recording the existing backend express/multer advisories in debt.md so they are tracked, but this does not block the step.

### Merged findings

Duplicates are combined. Axis: Sec = security, Qual = quality.

| # | Severity | Axis | File:line | Issue | Suggested fix |
| --- | --- | --- | --- | --- | --- |
| 1 | minor | Qual | apps/frontend/src/shared/ui/LoadingGrid/LoadingGrid.tsx:12-22 | The visually hidden styles go through `sx`, which turns `width: 1`/`height: 1` into `100%` and `margin: -1` into `-8px`. `clip` still hides the text. | Use string values (`'1px'`, `'-1px'`). |
| 2 | minor | Qual | apps/frontend/src/features/wishlist/use-wishlist.ts:64,77 | A removal whose product is already gone from the cache records index `-1`. If it then fails, rollback re-inserts the product before the last item instead of at the end. The final refetch corrects the order. | Treat `index < 0` as unknown and append. |
| 3 | minor | Sec | pnpm-lock.yaml (backend, existing before this step) | `pnpm audit --prod` reports express/multer transitive advisories (proxy-addr, multer, body-parser, qs). Real risk is low: no `trust proxy`, no uploads. They are not tracked in any `debt.md`. | Record them in debt.md; bump `@nestjs/platform-express` or add pnpm `overrides`. |
| 4 | nit | Qual | apps/frontend/src/app/AppLayout.tsx:52-63 | A failure shown inline on `/wishlist` produces a snackbar later on another page. This is not covered in decisions.md. | Record it, or mark the error as notified on `/wishlist` too. |
| 5 | nit | Qual | apps/frontend/src/shared/ui/LoadingGrid/LoadingGrid.tsx:35,39-41 | `aria-label` and the hidden text give the same name, so "Loading products" may be announced twice. | Drop `aria-label` if the tests allow it. |
| 6 | nit | Qual | apps/frontend/src/app/ErrorBoundary.tsx:13 | `reportError` shadows the global `window.reportError`. | Rename it to `logRenderError`. |
| 7 | nit | Sec | apps/frontend/src/shared/api/http.ts:21-27,58-59 | An abort during the body read surfaces as `INVALID_RESPONSE` rather than the abort error. React Query discards it, so the user sees nothing. | Rethrow `AbortError` from `readJson`. |
| 8 | nit | Qual | apps/frontend/src/shared/config/env.ts:8 | Only one trailing slash is stripped. | Use `/\/+$/`. |
| 9 | nit | Qual, Sec | pnpm-lock.yaml:4737 | `zod@4.3.6` remains, pulled only by the dev-only `eslint-plugin-react-hooks`. | Record it with the dev-only advisories in debt.md. |

### Verdict

**Ready to commit: yes.** There are no blocker or major findings. The minor findings and nits are still open; each needs its own prompt.
