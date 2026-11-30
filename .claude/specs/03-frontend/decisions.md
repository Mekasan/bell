# 03-frontend — decisions

Decisions taken during this step: context, options considered, choice, reason.

## Tests phase: dependencies

- **Versions (latest stable majors, caret on the resolved version).**
  - `apps/frontend` dependencies: `@tanstack/react-query@^5.108.4`, `react-router@^8.5.3`, `@mui/icons-material@^9.6.0`.
  - `apps/frontend` devDependencies: `@testing-library/user-event@^14.6.13`.
  - Reason: TanStack Query v5 is still the latest major. React Router's `latest` tag is v8 (v7 is on `version-7`), so the v8 notes were read (below).

- **Peer ranges raised within the same major.**
  - Context: `@mui/icons-material@9.6.0` peers on `@mui/material@^9.6.0` (installed 9.0.0); `react-router@8` peers on `react`/`react-dom` `>=19.2.7` (installed 19.2.5). Both produced unmet-peer warnings.
  - Options: install older icon/router versions to match; raise the existing ranges within their majors.
  - Choice: `@mui/material@^9.6.0`, `react@^19.3.1`, `react-dom@^19.3.1`.
  - Reason: same majors, no API change expected; the definition of done forbids unexplained install warnings. The remaining install warnings are pre-existing (`eslint-plugin-react-hooks` peer on ESLint 10 — step 01 debt; deprecated `node-abort-controller` via `@nestjs/cli` in the backend).

- **React Router v8 vs v7 — differences that matter here** (from `react-router/CHANGELOG.md` › v8.0.0 and the bundled `docs/`):
  - `react-router-dom` is removed: `RouterProvider` comes from `react-router/dom`; everything else (`createBrowserRouter`, `createMemoryRouter`, `Link`, `NavLink`, `useSearchParams`, `RouteObject`) from `react-router`.
  - Packages are ESM-only; fine for Vite and Vitest.
  - Minimum Node 22.22.0 (`engines`) and React 19.2.7. The local and CI Node (`.nvmrc` = `22`) satisfy it; the root `engines` field still allows `^20.19.0 || >=22.13.0` (see `debt.md`).
  - `hasErrorBoundary` is no longer accepted on `RouteObject`; use `errorElement` / `ErrorBoundary`.
  - Middleware always on; `context` in loaders/actions is a `RouterContextProvider`. Not used: this step has no loaders or actions (data via TanStack Query).
  - `meta` `data` → `loaderData`; trailing-slash data requests and pass-through requests are now default. Framework-mode only; not used.
  - Data-mode `createMemoryRouter(routes, { initialEntries })` + `RouterProvider` is unchanged, so `routes` can serve both the browser router and tests as the plan requires.

## Contract chosen by tests

The plan leaves the following details open; the tests pin them. In each case the simplest option consistent with the plan was chosen.

### Module shapes

- **`parseEnv(raw)`** returns an object with the key `VITE_API_URL` (the parsed string). It throws an `Error` whose message contains `VITE_API_URL`. The test environment does not rely on `env` itself: every HTTP-level test mocks `src/shared/config/env.ts` as `{ env: { VITE_API_URL: 'http://api.test/api' } }`, so a local `.env` cannot change the results. The HTTP layer must therefore read the base URL from `env` in that module.
- **`ApiError`**
  - Constructor: `new ApiError({ status, code, message, details? })`, extending `Error`.
  - Readable properties: `status`, `code`, `message` and `details`.
  - Client codes: `NETWORK_ERROR` and `INVALID_RESPONSE`. Their `status` is not asserted.
- **`request(path, schema, init?)`** calls `fetch(`${VITE_API_URL}${path}`, init)`; `path` starts with `/`. The tests normalise the call: the URL may be a string, `URL` or `Request`, and headers may be an object or `Headers`. It resolves with the schema output (transforms apply).
  - A 2xx body that is not valid JSON gives `INVALID_RESPONSE`, the same as a schema mismatch.
  - A JSON error body that does not match `ApiErrorSchema` gives `INTERNAL_ERROR` with the response status, the same as a non-JSON body.
- **`requestNoContent(path, init?)`** resolves to `undefined` on 2xx. Failures are handled the same way as in `request`.
- **Feature API requests** (asserted through a stubbed `fetch`):

  | Function                 | Method   | URL                    | Notes                                                                                                                            |
  | ------------------------ | -------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
  | `fetchStoreName()`       | `GET`    | `{base}/store-name`    | Resolves with the name string.                                                                                                   |
  | `fetchProducts(query)`   | `GET`    | `{base}/products`      | `type` and `search` go in the query string only when defined; no params for `{}`; values are URL-encoded. Resolves with `items`. |
  | `fetchWishlist()`        | `GET`    | `{base}/wishlist`      | Resolves with `items`.                                                                                                           |
  | `addToWishlist(id)`      | `POST`   | `{base}/wishlist`      | Header `Content-Type: application/json`, body `{"productId":id}`. Resolves with `item`.                                          |
  | `removeFromWishlist(id)` | `DELETE` | `{base}/wishlist/{id}` | Resolves with `undefined`.                                                                                                       |

  A response body that breaks the contract rejects with `INVALID_RESPONSE`.

- **`useWishlist()`** returns the `useQuery` result for key `['wishlist']`. The cached data is a `Product[]`, the same shape `fetchWishlist` returns.
- **`useWishlistIds()`** returns `Set<number>`; the Set is empty while the wishlist is loading.
- **`useWishlistToggle()`** returns the toggle function itself (`toggle(product: Product) => void`), mirroring `useNotify()`, which returns `notify`. The function is fire-and-forget: it must not return a promise that rejects. Whether it adds or removes is decided from the current `['wishlist']` cache.
  - Optimistic add appends the product (the tests do not depend on order).
  - Rollback restores the exact previous array.
  - The mutation is registered under `mutationKey: ['wishlist']`, asserted with `queryClient.isMutating({ mutationKey: ['wishlist'] })`.
- **The API functions receive the id as their first argument.** The tests read `mock.lastCall[0]`, so the implementation may pass extra arguments (for example TanStack's mutation context) without failing them.
- **`fetchProducts` query argument.** Tests compare it with `toEqual`, so `{ type: undefined, search: undefined }` and `{}` are equivalent. An empty search must be omitted (`undefined`), never sent as `''`. Expected requests:
  - `/`: `[{}]`
  - `/?type=Toys`: `[{}]` (an invalid type is never sent)
  - `/?type=Books&search=code`: exactly `[{ type: 'Books', search: 'code' }]`, with no initial unfiltered request
  - typing `code` on `/`: `[{}, { search: 'code' }]`, with no partial searches
- **`useNotify()`** returns `notify({ message, severity })`, where `severity` is an MUI `AlertColor`. The notification renders as `role="alert"` with the message text. Severity is not asserted. Toggle errors use `getUserMessage(error)`. The no-notification cases check that neither the specific text nor the generic text appears; they do not require "no alert at all", so a success notification would not break them, although the plan does not ask for one.
- **UI component props.** The plan only names the components; the tests use these props:

  | Component              | Props                                                                |
  | ---------------------- | -------------------------------------------------------------------- |
  | `WishlistToggleButton` | `{ productName: string; inWishlist: boolean; onToggle: () => void }` |
  | `ProductCard`          | `{ product: Product; action?: ReactNode }`                           |
  | `PriceTag`             | `{ price: number }`                                                  |

  `ProductGrid`, `LoadingGrid`, `ErrorState` and `EmptyState` are exercised only through the pages, so their props are free.

- **`ErrorBoundary`** is a component that wraps `children`. It works without a router and renders the text `Something went wrong` (an element whose text is exactly that) and a button `Reload`. Clicking Reload is not asserted. The integration test triggers a render error inside the routed catalog page with a product whose `name` getter throws (a valid `Product` type, no casts). The boundary therefore has to sit inside the route tree, for example around the `Outlet` or as an `errorElement`.

### DOM and accessibility contract

- **Test ids.** There is a single test id: `TestIds.loadingGrid = 'loading-grid'` on the `LoadingGrid` root. Skeletons have no role.
- **Layout.**
  - Header: the store name is inside the `banner` landmark (`<header>`, which MUI `AppBar` renders).
  - Nav: one `navigation` landmark containing the link `Products` (`href="/"`) and the link named `Wishlist, N items` / `Wishlist, 1 item` (`href="/wishlist"`). A count of 0 reads `Wishlist, 0 items`.
  - Skip link:
    - It is the first tab stop.
    - Its `href` is `#<id>`, where `<id>` is the id of the `main` landmark.
    - `main` has `tabindex="-1"` so it can receive focus.
    - Focus movement on click is not asserted, because happy-dom does not implement hash focus.
- **Catalog.**
  - Exactly one `h1` (`Products`).
  - Products are rendered as `listitem`s of the single `list` inside `main`, in server order. Each item has an `h2` with the name, the type as text, the formatted price, an `img` whose accessible name is the product name, and the toggle button.
  - Filter: a `group` named `Product type` containing buttons `All`, `Electronics`, `Books` and `Clothing` in that order, with `aria-pressed` reflecting the URL.
  - Search: `searchbox` named `Search products`.
  - Empty state: the text `No products found` and a **button** named `Clear filters`. Clicking it clears the URL query (`{}`), empties the search box and selects `All`.
  - Result count: an element whose text is exactly `10 products` / `1 product`, located inside an element with `aria-live="polite"` (it may be the same element).
  - Error state: a `role="alert"` inside `main` with `getUserMessage` text, plus a `Try again` button. The raw server message is never shown.
  - Previous results stay visible, with no loading grid, while a new filter is loading.
- **Wishlist page.**
  - One `h1` (`Wishlist`).
  - Items are `listitem`s inside `main`, each with a pressed toggle.
  - Empty state: the text `Your wishlist is empty` and a link `Browse products` (`href="/"`) inside `main`.
  - Removing the last item shows the empty state optimistically.
- **Not found.** One `h1` (`Page not found`) rendered inside the layout's `main`, with exactly one link inside `main` whose `href` is `/`. Its accessible name is free.
- **Titles.** `document.title` is exactly `Products`, `Wishlist` or `Page not found`, and it updates on client-side navigation.

### Test infrastructure

- **Helpers.**
  - `renderWithProviders(ui, { route?, queryClient? })` mounts `ui` as the element of a single `path: '*'` route.
  - `renderApp({ route?, queryClient? })` mounts the real `routes`.
  - Both use `createMemoryRouter` with `RouterProvider` from `react-router/dom`, wrapped as follows: MUI `ThemeProvider` (a local `createTheme({ cssVariables: true })`; there is no exported app theme to import) → `QueryClientProvider` → `NotificationsProvider` → router. Both return the RTL result plus `router` and `queryClient`.
  - URL assertions read `router.state.location` through `currentSearch(router)`, which is order-independent.
  - `createWrapper(queryClient)` is the `renderHook` wrapper (no router).
- **Test QueryClient.** Queries use `retry: false`, `staleTime: Infinity` and `gcTime: Infinity`; mutations use `retry: false`. Every request in a test is then caused by the behaviour under test (mount, key change, explicit refetch, invalidation), not by staleness.
- **Requests that never resolve.** "Stays in flight" is modelled with `pending()`, a promise that never settles. In the optimistic tests, every wishlist fetch after the first one is `pending()`, so the cache shows exactly what `onMutate` / `onError` left behind and a later refetch cannot mask a missing rollback.
- **Asserting that nothing changed.** These assertions run after `flushAsyncWork()`, which runs one `setTimeout(0)` macrotask inside `act`, because TanStack Query batches observer notifications with `setTimeout(0)`. This is a flush, not a sleep.
- **Timers.** No fake timers are used. The debounce is verified with real timers (see the "Deviations" entry in `progress.md`).

## Implement phase: Node engine range (plan amendment)

- **Context.** `react-router@8` declares `engines.node` `>=22.22.0`; the root `package.json` allowed `^20.19.0 || >=22.13.0`, so it advertised Node versions the frontend cannot run on (recorded in `debt.md` during the tests phase).
- **Options.** Keep the range and document the gap; raise the root range and pin `.nvmrc` to an exact 22.22+ version; raise the root range and keep `.nvmrc` at `22`.
- **Choice.** Root `engines.node` becomes `>=22.22.0`; `.nvmrc` stays `22` (plan › Amendments).
- **Reason.** The declared range must match the strictest dependency. `.nvmrc` `22` resolves to the latest 22.x, which already satisfies 22.22+, so pinning a patch version adds churn without benefit.

## Implement phase: decisions

- **`useWishlistToggle` invalidation.**
  - Context: AC-11 wants one refetch after the last overlapping mutation settles; tests keep refetches in flight forever.
  - Options: return the `invalidateQueries` promise from `onSettled` (mutation stays pending until the refetch ends); fire and forget.
  - Choice: `void queryClient.invalidateQueries(...)` when `isMutating({ mutationKey: ['wishlist'] }) === 1`.
  - Reason: in TanStack Query v5 the settling mutation still counts as running inside `onSettled`, hence `=== 1`. Not awaiting keeps the mutation from hanging on a slow refetch.
- **Add or remove is decided in `toggle`, from the `['wishlist']` cache** (an empty list when not loaded), and passed to the mutation as `add`. Rollback restores the snapshot taken in `onMutate`; with overlapping mutations the final invalidation corrects any clobbered state.
- **Query client defaults in `app/query-client.ts`** (`createQueryClient`, `shouldRetryQuery`): no retry when the error is an `ApiError` with a 4xx status, otherwise one retry; `staleTime` 30 s; mutations `retry: false`. `App` creates it with `useState`, so it is per app instance, not a module singleton.
- **Router created inside `App`** (`useState(() => createBrowserRouter(routes))`) so `routes` stay plain objects shared with `createMemoryRouter` in tests and rendering `<App />` twice does not share router state.
- **Error containment.** `AppLayout` renders `<ErrorBoundary key={pathname}><Outlet /></ErrorBoundary>`: the layout stays visible, and navigating away from a crashed page resets the boundary. `App` adds an outer boundary around the router.
- **Notifications.** A FIFO queue in `NotificationsProvider`; a single `Snackbar` keyed by notification id shows `queue[0]`. Close (the `Alert` close button, Escape or the 6 s timeout; click-away ignored) sets `closing`; the transition's `onExited` drops the item and shows the next. No effect is needed.
- **Image fallback.** On `onError` the card replaces the `img` with a `role="img"` placeholder labelled with the product name (same 4:3 box, an icon). The failed `src` is stored, so a product with a different image resets.
- **Search field.** Local draft state, committed to the URL 300 ms after the last keystroke (trimmed, `replace: true` so typing does not fill the history); external URL changes (such as "Clear filters") reset the draft with the "adjust state during render" pattern instead of an effect.
- **URL query** parsed by `readCatalogQuery` into an explicit `CatalogQuery` type (an unknown `type` is dropped) and written by `toSearchParams`; the query key is `['products', { type, search }]` with `keepPreviousData`.
- **Heading structure.** Page `h1` (Typography `h4`), product names `h2` (`h6` variant), empty and error boundary titles `h2`; the store name in the header is a `p`, so there is one `h1` per page.
- **Skip link** is a plain MUI `Link` to `#main-content`, shifted off-screen until focused; `main` has `tabIndex={-1}` and no focus outline (it is only focused programmatically).
- **Vendor chunk split** in `vite.config.ts` to remove the 500 kB build warning instead of raising `chunkSizeWarningLimit`.
- **Shared dependency on features.** `CatalogPage` uses `WishlistProductGrid` from `features/wishlist`, so both pages share the toggle wiring instead of duplicating it.

## Audit fixes: decisions

- **Red heart for "in wishlist".**
  - Context: the audit questioned the colour of the filled heart on the wishlist toggle.
  - Options: a neutral or primary-coloured icon; a red filled heart.
  - Choice: keep the red filled heart (outlined when not in the wishlist).
  - Reason: it follows the common "favourite" convention users already recognise. State is not conveyed by colour alone: the icon shape changes and the button has `aria-pressed` and a label.
- **Direct backend URL with CORS instead of a Vite proxy.**
  - Context: the audit suggested a Vite dev proxy so the frontend calls a same-origin `/api`.
  - Options: Vite `server.proxy` to the backend; call `VITE_API_URL` directly with the backend's CORS allowlist.
  - Choice: keep the direct backend URL with CORS.
  - Reason: development then exercises the same cross-origin path as a deployment where the frontend and API live on different origins, so a CORS misconfiguration shows up locally instead of only in production.

## Audit fixes: test contract

The audit amendments (AC-18 to AC-27) leave these details open; the tests pin them.

- **Abort signal in the feature API (AC-22).** `fetchStoreName(signal?: AbortSignal)`, `fetchProducts(query, signal?: AbortSignal)` and `fetchWishlist(signal?: AbortSignal)` take the signal as an optional trailing positional argument and pass it to `request` as `init.signal`.
  - Options: a positional `signal`; an options object `{ signal }`.
  - Choice: positional. It is the simplest shape, and the mutation functions keep the id as their first argument.
  - The API-level tests call the functions with `controller.signal` and assert that the signal `fetch` receives is aborted when the controller aborts. The test therefore allows passing the signal through as is or combining it, for example with `AbortSignal.any` and a timeout.
  - The query-level tests (`useWishlist`, the catalog products query, the store-name query) keep the API module mocked. They take the first `AbortSignal` among the mock's arguments (`abortSignalIn` in test-utils) and assert that `queryClient.cancelQueries()` aborts it. Only React Query's own signal passes that check: a private `AbortController` would never be aborted.
- **`request` / `requestNoContent` (AC-22)** must forward `init.signal`. A signal on every request, for example a timeout, is not required. `lastRequest()` now also reports `signal`, read from `init` or from a `Request` input.
- **Production mode in `parseEnv` (AC-26)** is read from the raw env object that Vite provides. The tests pass `{ DEV: false, PROD: true, MODE: 'production' }` for production and `{ DEV: true, PROD: false, MODE: 'development' }` for development, so the implementation may check either `PROD === true` or `MODE === 'production'`. An empty `VITE_API_URL` in production also throws, because empty means unset. Only one trailing slash is tested.
- **Root `errorElement` (AC-20)** is tested in its own file, `app/routes.layout-error.test.tsx`, with `vi.mock('./AppLayout')` replaced by a component that throws. The real `routes` are rendered, so only an `errorElement` / `ErrorBoundary` on the root route can show the fallback. React Router's default "Unexpected Application Error!" must not appear.
- **Fallback title (AC-24)** is a heading with level 1 named `Something went wrong`. On a crashed routed page it is the only `h1`.
- **Loading text (AC-24)** is a text node `Loading products` inside an element with `role="status"` and not inside `aria-hidden="true"`. The visually-hidden styling is not asserted.
- **Wishlist failure (AC-23)** is tested on `/`. The nav link's accessible name is exactly `Wishlist`, and no badge text `0` appears in the nav. "One notification" is proven by dismissing the alert (its `Close` button) and checking that no second alert follows, because notifications are queued.
- **Serialised mutations (AC-21)** are observed through the mocked API: the second `addToWishlist` / `removeFromWishlist` call happens only after the first promise settles. Both optimistic updates are still expected to show at once, so `onMutate` runs immediately; TanStack's `scope` queues only the `mutationFn`. Rollback is tested as "first add fails (500), second add succeeds", with the final refetch kept in flight. The cache must then hold the original items plus the successful one, so the rollback must restore only the item that failed, not the whole-list snapshot.
- **Focus after removal (AC-25)** is asserted once the removal has succeeded and the list no longer shows the item, so moving focus either optimistically or on success passes. The heading needs `tabIndex={-1}` to be focusable.
- **Image fallback (AC-27)**: after an `error` event on the image, the card has exactly one element with role `img` named after the product, and no element whose `src` is the failed URL. Whether the placeholder is an element with `role="img"` or an `<img>` with a different source is left open.
- **`SEARCH_MAX_LENGTH` (AC-19)** is exported from `@catalog/shared` and equals 100, and `ProductQuerySchema` accepts exactly that length and rejects one more. The frontend asserts `maxlength` equal to `String(SEARCH_MAX_LENGTH)`. The URL clamp is tested with `'x'.repeat(100) + 'yz'`, and the expected request is `[{ search: 'x'.repeat(100) }]`. That is the only request, so the clamp has to happen before the first request.

## Audit fixes: implementation decisions

- **No notification for a failed wishlist load on `/wishlist`.**
  - Context: AC-23 asks for one error notification when the wishlist request fails; the wishlist page already renders that failure inline with a retry.
  - Options: notify on every page; notify everywhere except `/wishlist`.
  - Choice: on `/wishlist` the failure shows only the inline error; the notification applies on the other pages.
  - Reason: page-level load failures render inline (code standards); a second message about the same failure on the same page is noise.
- **Focus after a failed removal on the wishlist page.**
  - Context: AC-25 moves focus to the `Wishlist` heading after a removal; the removal can fail and be rolled back.
  - Options: move focus back to the restored item's toggle; leave focus on the heading.
  - Choice: focus stays on the `Wishlist` heading; the item reappears and the error notification explains why.
  - Reason: moving focus a second time is disorienting and races the rollback render; the notification is announced, so the user learns what happened without losing their place.
- **Rollback restores only the failed product.**
  - Context: with `scope: { id: 'wishlist' }` (AC-21) only the `mutationFn` calls are queued; `onMutate` and the optimistic updates still apply immediately.
  - Options: restore the whole-list snapshot taken in `onMutate`; revert only the product whose mutation failed.
  - Choice: revert only the failed product (re-insert it after a failed removal, drop it after a failed add).
  - Reason: a snapshot taken before a concurrent, successful toggle would undo that toggle on rollback.

## Audit fixes: implementation notes

- **`shared/hooks/` folder.** Holds app-agnostic React hooks without feature knowledge (today `use-document-title.ts`). Features import from it; it imports from no feature.
- **`ApiError.cause`** is declared as a field (ES2020 `lib` has no `ErrorOptions`); alternative was raising the `lib`, which affects the whole frontend for one property.
- **Removal rollback keeps the position.** `onMutate` records the product's index; a failed removal re-inserts it there (clamped), so a single failed toggle restores the exact previous array.
- **`useNotifyWishlistFailure`** remembers the last notified error object in a ref, so navigating between pages does not repeat the notification for the same failure; a retry that fails again produces a new error and notifies again.
- **Focus on removal** moves to the `Wishlist` heading when the toggle is clicked (optimistic), through an `onRemove` prop on `WishlistProductGrid`.
- **Route `errorElement` is not reported** by our `reportError`; React Router logs it.
