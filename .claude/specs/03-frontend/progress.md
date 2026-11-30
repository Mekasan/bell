# 03-frontend — progress

## Baseline

Start of the tests phase: step 02 closed. The frontend is the step-01 scaffold (`src/App.tsx`, `src/main.tsx`, `src/App.test.tsx`); no router, query client, notifications or shared UI.

## Done

- Spec `plan.md` created.
- Dependencies added for the tests phase (see `decisions.md` › "Tests phase: dependencies").
- Implement phase: all plan tasks 1-8 and the amendment (root `engines.node` `>=22.22.0`, `.nvmrc` unchanged). Details under "Implement".

## Deviations from plan

- **Tests phase: debounce verified with real timers, not fake timers.** The plan says "debounced 300 ms". The test uses real timers. It asserts that no intermediate value (`?search=c`, `?search=co`, …) ever reaches the URL or a request, that the URL is unchanged right after typing, and that the update lands at least 250 ms after the last keystroke (300 ms minus scheduling slack) and within `waitFor`'s 1 s. Reason: Testing Library's `waitFor`/`findBy*` cannot advance Vitest fake timers, and switching back to real timers drops pending fake timers, including TanStack Query's `setTimeout(0)` notifications. Real timers give a deterministic test with no sleeps.
- **Tests phase: `App.tsx` QueryClient defaults are not asserted.** Tests render `routes` with their own QueryClient (`retry: false`, as the `testing` skill requires). The production defaults (no retry on 4xx, one retry otherwise, `staleTime` 30 s, mutations never retry) are left to review (AC-16/17). Asserting a retry would need the default 1 s retry delay or fake timers.
- **Tests phase: notification queueing and image-error fallback are not asserted.** The plan defines neither how a notification is dismissed nor what the image fallback renders, so a test would pin an arbitrary UI. Both are covered by review.

## Tests

### Files

Created (all under `apps/frontend/src/`):

- Helpers: `shared/test-ids.ts`; `shared/test-utils/index.ts`, `render.tsx` (`renderWithProviders`, `renderApp`, `createTestQueryClient`, `createWrapper`, `TestProviders`, `currentSearch`), `fixtures.ts` (products, `makeProducts`, `makeApiError`), `deferred.ts` (`createDeferred`, `pending`, `flushAsyncWork`), `fetch-stub.ts` (`stubFetch`, `jsonResponse`, `lastRequest`).
- Tests: `shared/config/env.test.ts`, `shared/api/http.test.ts`, `shared/api/api-error.test.ts`, `app/api.test.ts`, `features/catalog/api.test.ts`, `features/wishlist/api.test.ts`, `shared/ui/WishlistToggleButton/WishlistToggleButton.test.tsx`, `shared/ui/ProductCard/ProductCard.test.tsx`, `shared/ui/PriceTag/PriceTag.test.tsx`, `shared/notifications/notifications.test.tsx`, `app/App.test.tsx`, `app/AppLayout.test.tsx`, `app/routes.test.tsx`, `app/ErrorBoundary.test.tsx`, `features/catalog/CatalogPage.test.tsx`, `features/wishlist/use-wishlist.test.tsx`, `features/wishlist/WishlistPage.test.tsx`.

Deleted: `apps/frontend/src/App.test.tsx`, the scaffold test. It was the source of the step-01 `as unknown as` debt, and `app/App.test.tsx` replaces it. `src/App.tsx` and `src/main.tsx` are untouched; they belong to the implementer.

17 suites, 116 tests.

### AC → tests

| AC    | Test file                                                                            | Tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1  | `shared/config/env.test.ts`                                                          | defaults VITE_API_URL to http://localhost:3000/api when it is not set; accepts an explicit http(s) URL; throws naming VITE_API_URL for a value that is not a URL; throws naming VITE_API_URL for a non-http(s) URL                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| AC-2  | `shared/api/http.test.ts`                                                            | resolves with the body parsed by the given schema on a valid 2xx; requests the path relative to VITE_API_URL and forwards init; returns the schema output, not the raw body; rejects with INVALID_RESPONSE when a 2xx body fails the schema; … when a 2xx body is not JSON; rejects with the status, code, message and details of an ApiError body; maps a 404 ApiError body to its domain code; rejects with INTERNAL_ERROR and the response status for a non-JSON error body; … for a JSON error body that is not an ApiError; rejects with NETWORK_ERROR when fetch itself fails; (requestNoContent) resolves with undefined on 204; rejects with the ApiError body on a non-2xx; rejects with NETWORK_ERROR when fetch itself fails |
| AC-2  | `shared/api/api-error.test.ts`                                                       | is an Error carrying status, code, message and details                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| AC-3  | `shared/api/api-error.test.ts`                                                       | maps %i %s to its fixed user text (×5); maps %i %s to the generic text (INTERNAL_ERROR, NOT_FOUND, INVALID_RESPONSE); returns the generic text for an Error / a string / undefined / null / an ApiError-like plain object; never returns the server message                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| AC-4  | `app/AppLayout.test.tsx`                                                             | shows the store name in the header; falls back to "Product Library" when the store name request fails; has a navigation landmark with links to Products and Wishlist; names the wishlist link with the item count (plural); (singular); renders the skip link as the first tab stop; points the skip link at the focusable main landmark; navigates to the wishlist page through the nav link                                                                                                                                                                                                                                                                                                                                           |
| AC-4  | `app/App.test.tsx`                                                                   | renders the layout and the catalog with its own providers and router                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| AC-4  | `app/api.test.ts`                                                                    | GETs /store-name and resolves with the name; rejects when the response does not match the contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| AC-5  | `features/catalog/CatalogPage.test.tsx`                                              | renders the "Products" h1; renders every product as a list item with name (h2), type, price, image and wishlist toggle; marks products that are already in the wishlist as pressed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| AC-5  | `shared/ui/ProductCard/ProductCard.test.tsx`, `shared/ui/PriceTag/PriceTag.test.tsx` | renders the product as an article with its name as h2, type, price and image; renders the action slot inside the card; formats %d as %s (en-US, USD) (×4)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| AC-6  | `features/catalog/CatalogPage.test.tsx`                                              | requests all products with an empty query by default; offers All and the three product types in the "Product type" group; choosing Books sets ?type=Books and requests { type: "Books" }; choosing All removes the type from the URL and the request; typing a search updates ?search= only after the debounce and requests it once; keeps the type when a search is typed; clearing the search removes it from the URL and the request; opening /?type=Books&search=code initialises the controls and the first request; treats an unknown type in the URL (/?type=Toys) as All; keeps the previous results visible while a new filter is loading                                                                                      |
| AC-6  | `features/catalog/api.test.ts`                                                       | GETs /products without query parameters when no filter is set; sends type and search as query parameters; omits an undefined type while sending the search; rejects when an item does not match the Product contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| AC-7  | `features/catalog/CatalogPage.test.tsx`                                              | shows loading skeletons while the first request is pending; shows the user message with "Try again" on error, and retrying refetches; shows "No products found" with "Clear filters", which clears the URL query; announces "10 products" in a polite live region; announces "1 product" in the singular                                                                                                                                                                                                                                                                                                                                                                                                                                |
| AC-8  | `shared/ui/WishlistToggleButton/WishlistToggleButton.test.tsx`                       | is named "Add {name} to wishlist" and not pressed …; is named "Remove {name} from wishlist" and pressed …; shows a tooltip with the same text on hover; calls onToggle once on click; is reachable with Tab and calls onToggle on Enter and on Space                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| AC-9  | `features/wishlist/use-wishlist.test.tsx`                                            | returns the ids of the wishlist items as a Set; returns an empty Set while the wishlist is loading; updates the cache optimistically before the request resolves; is not overwritten by a wishlist fetch that was in flight when the toggle started; rolls back and notifies with the user message on a 500; rolls back and notifies "no longer available" on a 404 PRODUCT_NOT_FOUND; keeps the item and does not notify on a 409 ALREADY_IN_WISHLIST                                                                                                                                                                                                                                                                                  |
| AC-9  | `features/catalog/CatalogPage.test.tsx`                                              | adding presses the toggle and updates the header count before the request resolves; a 500 on add rolls back and shows the user message in a notification; a 409 ALREADY_IN_WISHLIST on add keeps it pressed without an error notification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| AC-9  | `features/wishlist/api.test.ts`, `shared/notifications/notifications.test.tsx`       | POSTs { productId } as JSON and resolves with the added item; rejects with ALREADY_IN_WISHLIST on 409; shows the notified message in an alert                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| AC-10 | `features/wishlist/use-wishlist.test.tsx`                                            | updates the cache optimistically before the request resolves; rolls back to the previous list and notifies on a 500; keeps the item removed and does not notify on a 404 NOT_IN_WISHLIST                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| AC-10 | `features/catalog/CatalogPage.test.tsx`                                              | removing unpresses the toggle and updates the header count before the request resolves; a 500 on remove rolls back and shows the user message in a notification; a 404 NOT_IN_WISHLIST on remove keeps it unpressed without an error notification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| AC-10 | `features/wishlist/api.test.ts`                                                      | DELETEs /wishlist/:productId and resolves with undefined on 204; rejects with NOT_IN_WISHLIST on 404                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| AC-11 | `features/wishlist/use-wishlist.test.tsx`                                            | refetches the wishlist after a single mutation settles; with two overlapping toggles, refetches once, after the last one settles                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| AC-12 | `features/wishlist/WishlistPage.test.tsx`                                            | renders the "Wishlist" h1 and every item with a pressed toggle; removes an item from the list optimistically; shows the empty state once the last item is removed; shows "Your wishlist is empty" with a "Browse products" link to /; shows loading skeletons while the wishlist is pending; shows the user message with "Try again" on error, and retrying refetches                                                                                                                                                                                                                                                                                                                                                                   |
| AC-12 | `features/wishlist/use-wishlist.test.tsx`, `features/wishlist/api.test.ts`           | loads the wishlist under the ["wishlist"] query key; GETs /wishlist and resolves with the items                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| AC-13 | `app/routes.test.tsx`                                                                | shows the "Page not found" h1; offers a link home inside the main content                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| AC-14 | `app/routes.test.tsx`                                                                | is "Products" on the catalog page; is "Wishlist" on the wishlist page; is "Page not found" on an unknown route; follows client-side navigation between pages                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| AC-15 | `app/ErrorBoundary.test.tsx`                                                         | renders its children when nothing throws; replaces a throwing subtree with "Something went wrong" and a Reload button; catches a render error inside a routed page instead of leaving a blank screen                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

AC-16 (review) and AC-17 (command) are not covered by tests.

### Verification against a throwaway implementation

A throwaway implementation was written from the spec in a copy of the repo outside the working tree, in the session scratchpad. None of it was copied into the repo. Against that implementation, 17/17 suites and 116/116 tests pass, with no stderr output (no act warnings) and `tsc --noEmit` reports 0 errors, test files included. Deliberate bugs (mutants) were applied to that implementation and each one made at least one test fail:

- no debounce
- no `keepPreviousData`
- invalidate on every settle
- no `mutationKey`
- rollback on the "already in desired state" errors
- no `cancelQueries`
- no ErrorBoundary around the page
- no `tabIndex` on `main`
- server message leaked
- wrong pluralisation
- missing `Product Library` fallback
- raw `type` passed through
- partial "Clear filters"
- no `aria-pressed`
- no `loading="lazy"`
- wrong code for non-JSON error bodies
- any URL protocol accepted
- missing title

### Check results (repo, tests phase)

- `pnpm --filter frontend test`: **red as expected**. All 17 suites fail at import time with `Failed to resolve import` for the production modules that do not exist yet: `./env`, `./http`, `./api-error`, `./api` (app/catalog/wishlist), `./use-wishlist`, `.` (notifications), `..` (shared/ui), `./App`, `./ErrorBoundary`, plus `routes` and `notifications` through test-utils. No assertion or syntax failures.
- `pnpm lint`: green.
- `pnpm format:check`: the test files are clean. It fails only on `.claude/specs/03-frontend/plan.md`, which already had the issue before this phase; the tests phase did not touch it.
- `pnpm typecheck` (frontend): 36 × TS2307 "Cannot find module" (production modules, see above) and 1 × TS7031 in `CatalogPage.test.tsx:44`. The TS7031 is a consequence of `fetchProducts` being unresolved: `mock.calls` is untyped, so the destructured `query` is implicitly `any`. It disappears once `features/catalog/api.ts` exists; with the throwaway implementation the typecheck has 0 errors. There are no other type errors in the tests.

### Open questions for the implement phase

- Run `pnpm format` on `plan.md` (not done in the tests phase).
- `routes` must be a `RouteObject[]` that renders the pages inside `AppLayout`, with `*` → `NotFoundPage` inside the layout too (the tests look for the home link inside `main`). A render error in a page must be caught below the router (for example `ErrorBoundary` around the `Outlet`, or an `errorElement` that renders the same UI).
- `useWishlistToggle()` must return a function that does not reject (fire-and-forget `mutate`). A returned rejected promise would surface as an unhandled rejection in tests.
- The test QueryClient uses `staleTime: Infinity`; observer notifications are batched with `setTimeout(0)`. Implementations must not rely on a refetch-on-mount for correctness.

## Implement

### Files

Created (under `apps/frontend/`): `.env.example`; `src/shared/config/env.ts`; `src/shared/api/{api-error,http}.ts`; `src/shared/hooks/use-document-title.ts`; `src/shared/notifications/{NotificationsProvider.tsx,notifications-context.ts,index.ts}`; `src/shared/ui/{PriceTag,WishlistToggleButton,ProductCard,ProductGrid,LoadingGrid,ErrorState,EmptyState}/` (component + `index.ts`) and `src/shared/ui/index.ts`; `src/app/{App,AppLayout,ErrorBoundary,NotFoundPage}.tsx`, `src/app/{api,query-client,theme}.ts`, `src/app/routes.tsx`; `src/features/catalog/{CatalogPage.tsx,ProductTypeFilter.tsx,SearchField.tsx,catalog-query.ts,api.ts}`; `src/features/wishlist/{WishlistPage.tsx,WishlistProductGrid.tsx,use-wishlist.ts,api.ts}`.

Changed: root `package.json` (`engines.node`); `apps/frontend/src/main.tsx` (renders `app/App`, no `CssBaseline` there any more); `apps/frontend/vite.config.ts` (vendor chunks, see deviations); `.claude/specs/03-frontend/plan.md` (formatted by `pnpm format`, the open question from the tests phase).

Deleted: `apps/frontend/src/App.tsx` (scaffold). No test file, test-utils file or `test-ids.ts` was touched (`git status` shows none).

### Deviations

- **Vendor chunk split in `vite.config.ts`.** The production build warned "chunk larger than 500 kB" (732 kB). The definition of done forbids unexplained warnings, so `build.rolldownOptions.output.codeSplitting.groups` splits `mui`/`emotion` and `react`/`react-router` into their own chunks (largest chunk now 311 kB, no warning). Not in the plan; it is a build-config change only.
- **`LoadingGrid` takes a required `label` prop** (the plan leaves its props free): it is a `role="status"` region with that accessible name, so screen readers hear "Loading products" / "Loading wishlist".
- **`ErrorBoundary` also wraps `RouterProvider` in `App`**, in addition to wrapping the `Outlet` in the layout, so a failure in the layout itself does not blank the screen.
- **Notification queue** has no explicit max length; each notification waits for the previous one to leave (6 s auto-hide or close button).

### Verification of review-only ACs (AC-16)

MUI v9 API use was checked against the installed type declarations in `apps/frontend/node_modules/@mui/material` (the `mui-mcp` tools are not available to the subagent): `ButtonBase.d.ts` (`nativeButton`), `Snackbar.d.ts` (`slotProps.transition`, `onClose` reasons, `autoHideDuration`), `Grid` (`size`, `component`), `ToggleButtonGroup.d.ts` (`exclusive`, `onChange`). Mapping to the rules is in the final report of the phase.

### Check results (repo root)

- `pnpm format:check`: green.
- `pnpm lint`: green, no warnings.
- `pnpm typecheck`: green (shared, backend, frontend).
- `pnpm test`: shared 6 files / 148 tests, backend 18 files / 153 tests, frontend 17 files / 116 tests, all passed; no stderr or act warnings.
- `pnpm build`: green, no warnings (frontend: `index` 112 kB, `react` 308 kB, `mui` 311 kB).

### Dev verification (`pnpm dev`)

The frontend calls the backend directly (`VITE_API_URL` default `http://localhost:3000/api`, CORS allows `http://localhost:5173`); there is no Vite proxy.

- `curl -i http://localhost:5173/` -> `200 OK`, the app HTML. `curl http://localhost:5173/src/main.tsx` -> transformed module importing `/src/app/App.tsx` (`200`).
- `curl http://localhost:3000/api/store-name` -> `{"name":"The Tech Library"}`.
- `curl 'http://localhost:3000/api/products?type=Books'` with `Origin: http://localhost:5173` -> `200`, `Access-Control-Allow-Origin: http://localhost:5173`, body `{"items":[{"id":2,"name":"JavaScript: The Good Parts","type":"Books",...`.
- Preflight `OPTIONS /api/wishlist` (`Access-Control-Request-Method: POST`, header `content-type`) -> `204`, `Access-Control-Allow-Methods: GET,POST,DELETE`, `Access-Control-Allow-Headers: content-type`.
- `GET /api/wishlist` -> `{"items":[]}`.
- Not verified in a browser (no browser tooling in this phase): the rendered UI against the real backend, and the images (backend CSP only applies to API responses).
- Dev processes were killed afterwards; ports 3000 and 5173 are free, no `nest`/`vite`/`tsc --watch` process is left.

## Audit fixes: tests

### Files

Changed test infrastructure:

- `apps/frontend/src/shared/test-utils/fetch-stub.ts`: `RecordedRequest.signal`.
- `apps/frontend/src/shared/test-utils/abort.ts` (new): `abortSignalIn`.
- `apps/frontend/src/shared/test-utils/index.ts`: re-exports `abortSignalIn`.

Created: `apps/frontend/src/app/routes.layout-error.test.tsx`.

Changed: `packages/shared/src/catalog.test.ts`, plus these files under `apps/frontend/src/`:

- `shared/api/http.test.ts`
- `shared/config/env.test.ts`
- `app/api.test.ts`
- `app/AppLayout.test.tsx`
- `app/ErrorBoundary.test.tsx`
- `features/catalog/api.test.ts`
- `features/catalog/CatalogPage.test.tsx`
- `features/wishlist/api.test.ts`
- `features/wishlist/use-wishlist.test.tsx`
- `features/wishlist/WishlistPage.test.tsx`
- `shared/notifications/notifications.test.tsx`
- `shared/ui/ProductCard/ProductCard.test.tsx`

No production code was touched.

### AC → tests

| AC    | Test file                                                                          | Tests                                                                                                                                                                                                                                                                                                                                                                 |
| ----- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-18 | `features/catalog/CatalogPage.test.tsx`                                            | `AC-18: keeps a trailing space typed before a pause longer than the debounce`; `AC-18: keeps leading spaces in the field while the URL and request get the trimmed value`                                                                                                                                                                                             |
| AC-19 | `packages/shared/src/catalog.test.ts`                                              | `AC-19: is 100`; `AC-19: is the limit ProductQuerySchema enforces on search`                                                                                                                                                                                                                                                                                          |
| AC-19 | `features/catalog/CatalogPage.test.tsx`                                            | `AC-19: limits the search field to SEARCH_MAX_LENGTH characters`; `AC-19: clamps a URL search longer than 100 characters to its first 100 before the request`                                                                                                                                                                                                         |
| AC-20 | `app/routes.layout-error.test.tsx`                                                 | `AC-20: shows the app fallback when the layout throws while rendering`; `AC-20: shows the app fallback for a layout error on any route`                                                                                                                                                                                                                               |
| AC-21 | `features/wishlist/use-wishlist.test.tsx`                                          | `AC-21: starts the second wishlist request only after the first settles`; `AC-21: sends the DELETE of a rapid add-then-remove only after the POST settles`; `AC-21: rolling back a failed toggle does not undo a different, successful toggle`                                                                                                                        |
| AC-22 | `shared/api/http.test.ts`                                                          | `AC-22: request forwards the caller signal to fetch, …`; `AC-22: requestNoContent forwards the caller signal to fetch, …`                                                                                                                                                                                                                                             |
| AC-22 | `app/api.test.ts`, `features/catalog/api.test.ts`, `features/wishlist/api.test.ts` | `AC-22: forwards the abort signal it receives to the request` (one per file)                                                                                                                                                                                                                                                                                          |
| AC-22 | `features/wishlist/use-wishlist.test.tsx`                                          | `AC-22: passes React Query's abort signal to fetchWishlist`; `AC-22: a toggle aborts the wishlist request that is in flight`                                                                                                                                                                                                                                          |
| AC-22 | `features/catalog/CatalogPage.test.tsx`                                            | `AC-22: passes React Query's abort signal to fetchProducts`                                                                                                                                                                                                                                                                                                           |
| AC-22 | `app/AppLayout.test.tsx`                                                           | `AC-22: passes React Query's abort signal to fetchStoreName`                                                                                                                                                                                                                                                                                                          |
| AC-23 | `app/AppLayout.test.tsx`                                                           | `AC-23: shows the wishlist link without a count when the wishlist request fails`; `AC-23: shows exactly one error notification with the user message when the wishlist request fails`                                                                                                                                                                                 |
| AC-24 | `app/ErrorBoundary.test.tsx`                                                       | `AC-15, AC-24: replaces a throwing subtree with a "Something went wrong" h1 and a Reload button` (changed); `AC-15, AC-24: catches a render error inside a routed page …` (changed); `AC-24: the fallback title of a crashed page is the only h1`                                                                                                                     |
| AC-24 | `features/catalog/CatalogPage.test.tsx`                                            | `AC-24: the loading region contains the text "Loading products"`                                                                                                                                                                                                                                                                                                      |
| AC-25 | `features/wishlist/WishlistPage.test.tsx`                                          | `AC-25: moves focus to the "Wishlist" heading after removing an item`; `AC-25: moves focus to the "Wishlist" heading after removing the last item`                                                                                                                                                                                                                    |
| AC-26 | `shared/config/env.test.ts`                                                        | `AC-26: treats an empty VITE_API_URL as unset …`; `AC-26: strips a trailing slash …`; `AC-26: still uses the default when VITE_API_URL is missing outside production`; `AC-26: throws naming VITE_API_URL when it is missing in production mode`; `AC-26: throws … when it is empty in production mode`; `AC-26: accepts an explicit VITE_API_URL in production mode` |
| AC-27 | `shared/notifications/notifications.test.tsx`                                      | `AC-27: shows two notifications one after another, the second after the first is dismissed`                                                                                                                                                                                                                                                                           |
| AC-27 | `shared/ui/ProductCard/ProductCard.test.tsx`                                       | `AC-27: replaces an image that fails to load with a placeholder labelled with the product name`                                                                                                                                                                                                                                                                       |

### Failure reasons against the current implementation

Frontend: 27 failed, 121 passed (148). Shared: 2 failed, 148 passed. Every failure comes from behaviour that does not exist yet:

- **AC-18 (both tests).** The field value is `clean` / `code` instead of `clean ` / `  code`: the draft is reset to the trimmed URL value.
- **AC-19, maxlength.** `maxlength` is missing. `SEARCH_MAX_LENGTH` is not exported yet, so the expected value reads `"undefined"`.
- **AC-19, clamp.** The request carries all 102 characters.
- **AC-19, shared.** `SEARCH_MAX_LENGTH` is `undefined`.
- **AC-20 (both tests).** React Router's "Unexpected Application Error!" is shown; the root route has no `errorElement`.
- **AC-21, ordering.** `addToWishlist` is called twice before the first request settles.
- **AC-21, add then remove.** `removeFromWishlist` is called while the POST is pending.
- **AC-21, rollback.** The ids are `{1}` instead of `{1, 3}`: the whole-list snapshot rollback wipes the successful toggle.
- **AC-22, feature API functions (3 tests).** `fetch` receives no signal (`undefined`): the functions ignore the extra argument.
- **AC-22, query level (4 tests).** The mocked API functions receive no `AbortSignal`, because the query functions do not pass React Query's signal. This includes "a toggle aborts the wishlist request that is in flight".
- **AC-23.** There is no link named exactly `Wishlist` (it is `Wishlist, 0 items`), and no alert appears.
- **AC-24.** The fallback title is an `h2`, and the text `Loading products` exists only as an `aria-label`.
- **AC-25.** Focus is not on the `h1`, because the focused toggle was unmounted.
- **AC-26.** An empty value throws "Invalid URL", the trailing slash is kept, and there is no throw in production mode.

Tests that already pass, and why:

- **AC-26, `still uses the default … outside production` and `accepts an explicit VITE_API_URL in production mode`.** Positive controls; the current default and URL validation already satisfy them.
- **AC-26, `throws … when it is empty in production mode`.** Passes only by coincidence: today an empty string throws as "Invalid URL". It keeps its value once empty means unset.
- **AC-27 (both tests).** `NotificationsProvider` already queues FIFO and shows the next item after the exit transition, and `ProductCard` already swaps to a `role="img"` placeholder `onError`. The audit only noted that these tests were missing.
- **AC-22, `request` / `requestNoContent` forward the caller signal (2 tests in `http.test.ts`).** `http.ts` already passes `init` to `fetch` unchanged. They guard against a regression when the implementation adds its own signal handling.

### Deviations

- The query-level AC-22 tests are key-agnostic (`queryClient.cancelQueries()` with no filter) because the store-name query key is not part of the contract.
- The AC-20 test mocks `./AppLayout` in its own file, because `vi.mock` is hoisted per file.

### Check results (tests phase)

- `pnpm format:check`: green.
- `pnpm lint`: green (exit 0).
- `pnpm typecheck`: shared fails with TS2305 (`SEARCH_MAX_LENGTH` not exported) in `catalog.test.ts`; the frontend has three TS2554 errors and one TS2305 error, all listed under "Expected type errors" below. The backend is green. All of these errors come from contract details that do not exist yet.

### Expected type errors

- `apps/frontend/src/app/api.test.ts`: TS2554, `fetchStoreName(signal)` — 0 arguments expected.
- `apps/frontend/src/features/catalog/api.test.ts`: TS2554, `fetchProducts(query, signal)` — 1 argument expected.
- `apps/frontend/src/features/wishlist/api.test.ts`: TS2554, `fetchWishlist(signal)` — 0 arguments expected.
- `apps/frontend/src/features/catalog/CatalogPage.test.tsx`: TS2305, `SEARCH_MAX_LENGTH` is not exported from `@catalog/shared`.
- `packages/shared/src/catalog.test.ts`: TS2305, `SEARCH_MAX_LENGTH` is not exported from `./index`.

The frontend resolves `@catalog/shared` from `dist`, so the shared package must be rebuilt after adding the constant.

## Audit fixes: implement

### Done

- AC-18: the search field keeps the typed draft (spaces included) when the URL receives the trimmed commit; only an external URL change (for example "Clear filters") resets it.
- AC-19: `SEARCH_MAX_LENGTH` (100) in `@catalog/shared`, used by `ProductQuerySchema`, the field's `maxLength` and the URL clamp in `readCatalogQuery`.
- AC-20: `ErrorFallback` is the root route's `errorElement`; `ErrorBoundary` renders the same component.
- AC-21: `scope: { id: 'wishlist' }`; rollback reverts only the failed product (a removed product returns to its old index).
- AC-22: `fetchStoreName`, `fetchProducts`, `fetchWishlist` take a trailing `signal`; all three queries pass React Query's signal. A cancelled `fetch` rethrows the original abort error instead of `NETWORK_ERROR`.
- AC-23: `AppLayout` shows the link without a count and notifies once per failure (not on `/wishlist`).
- AC-24: fallback title is an `h1`; `LoadingGrid` has visually hidden text.
- AC-25: `WishlistProductGrid` takes `onRemove`; the wishlist page focuses its `h1` (`tabIndex={-1}`).
- AC-26: `parseEnv` treats empty as unset, strips one trailing slash, throws in production when missing.
- AC-27: already satisfied; covered by tests.
- Non-behavioural: `reportError` in `ErrorBoundary.componentDidCatch`; `features/wishlist/index.ts`; `ProductQuery` replaces `CatalogQuery` and `ProductFilter`; `zod` `^4.6.6` in shared, frontend and backend; `referrerPolicy="no-referrer"`; `cause` on `NETWORK_ERROR`; theme spacing for the search field width; grid constants exported from `ProductGrid/index.ts`.

### Deviations

- `ApiError` declares `cause` itself instead of using `super(message, { cause })`, because the frontend `lib` is ES2020 (no `ErrorOptions`).
- The route-level `errorElement` does not call `reportError`: React Router already logs errors it catches.

### Check results

- `format:check`, `lint` (no warnings), `typecheck`, `build` (no chunk-size warning): green.
- `test`: shared 150, backend 153, frontend 148 passed; no act() warnings or console noise.

## Status

**Step 03 closed.** The final check (`audit.md` › "Final check") found no blocker or major findings. Its verdict is `Ready to commit: yes`. Its minor findings and nits are still open; each needs its own prompt.
