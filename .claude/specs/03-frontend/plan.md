# Step 03 — Frontend: catalog and wishlist

## Goal

App shell, typed API layer with unified error handling, catalog page with server-side filter and search, wishlist page, and the optimistic wishlist toggle. Accessible by default. Follows the `mui-v9` skill.

## Dependencies

`@tanstack/react-query`, `react-router`, `@mui/icons-material`; dev `@testing-library/user-event` (installed in the tests phase).

## Tasks

1. **Config** `src/shared/config/env.ts`: zod-parsed `import.meta.env`; `VITE_API_URL` (http(s) URL, default `http://localhost:3000/api`); an invalid value throws naming the variable. `apps/frontend/.env.example`.
2. **HTTP layer** `src/shared/api/`: `request(path, schema, init?)` validates 2xx bodies with the given shared schema; `requestNoContent(path, init?)` for 204. Failures become `ApiError` with `status`, `code` (a shared `ErrorCode` or the client codes `NETWORK_ERROR`, `INVALID_RESPONSE`), `message`, `details`. Non-2xx bodies are parsed with `ApiErrorSchema`; an unparseable error body gives code `INTERNAL_ERROR` with the response status. `getUserMessage(error)` maps to fixed user text and never returns a server message:
   - `VALIDATION_ERROR` → `Please check your input and try again.`
   - `PRODUCT_NOT_FOUND` → `This product is no longer available.`
   - `ALREADY_IN_WISHLIST` → `This product is already in your wishlist.`
   - `NOT_IN_WISHLIST` → `This product is no longer in your wishlist.`
   - `NETWORK_ERROR` → `Can't reach the server. Check your connection and try again.`
   - anything else, including non-`ApiError` values → `Something went wrong. Please try again.`
3. **App shell** `src/app/`: `routes.tsx` (route objects used by both the browser router and tests), `App.tsx` (providers: QueryClient, theme with `cssVariables: true`, notifications, router), `AppLayout.tsx` (skip link `Skip to main content` → `main`; `header` with the store name, falling back to `Product Library` when the request fails; `nav` with links `Products` and `Wishlist`, the latter with a count badge and accessible name `Wishlist, N items` / `Wishlist, 1 item`), `ErrorBoundary.tsx`, `NotFoundPage.tsx`. QueryClient defaults: no retry on 4xx, one retry otherwise, `staleTime` 30 s, mutations never retry. Each page sets `document.title` and renders one `h1`. `main.tsx` renders `src/app/App`; the scaffold `src/App.tsx` is removed.
4. **Notifications** `src/shared/notifications/`: `NotificationsProvider` and `useNotify()` → `notify({ message, severity })`; one Snackbar with an Alert, queued.
5. **Shared UI** `src/shared/ui/` (presentational, no data fetching): `ProductCard` (`article`; image with `alt` = product name, fixed 4:3 aspect ratio, `loading="lazy"`, fallback on error; name as `h2`; type as a Chip; `PriceTag`; an `action` slot), `PriceTag` (`Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })`), `WishlistToggleButton` (`IconButton`, `Favorite` / `FavoriteBorder`, `aria-pressed`, name `Add {name} to wishlist` / `Remove {name} from wishlist`, tooltip with the same text), `ProductGrid` (list semantics, responsive Grid `size`), `LoadingGrid`, `ErrorState` (alert + `Try again`), `EmptyState`.
6. **Catalog** `src/features/catalog/` (`/`): `type` and `search` live in the URL query; an invalid `type` in the URL is ignored. `ProductTypeFilter`: ToggleButtonGroup labelled `Product type` with `All` and the three types. `SearchField`: labelled `Search products`, type search, debounced 300 ms. Query key `['products', { type, search }]` with previous data kept while refetching. States: loading skeletons; error → `ErrorState` with the user message and retry; empty → `No products found` with `Clear filters`. Result count in an `aria-live="polite"` region: `10 products` / `1 product`.
7. **Wishlist** `src/features/wishlist/`: `useWishlist()` (query key `['wishlist']`), `useWishlistIds()` → `Set<number>`, `useWishlistToggle()` → `toggle(product)`, optimistic with `mutationKey: ['wishlist']`: cancel queries, snapshot, update the cache; on error roll back and `notify` with `getUserMessage`, except `ALREADY_IN_WISHLIST` on add and `NOT_IN_WISHLIST` on remove (desired state already reached: no rollback, no error notification); invalidate `['wishlist']` only when the last running wishlist mutation settles. Wishlist page `/wishlist`: `h1` `Wishlist`, items via `ProductGrid` with the toggle, empty state `Your wishlist is empty` with a link `Browse products` to `/`, loading and error states.
8. **Hygiene**: no `as unknown as` (fixes the step-01 debt item for the scaffold test); the URL query is typed explicitly (not from `z.input` of `ProductQuerySchema`).

## Contract for tests

- Frontend tests are `*.test.ts(x)` next to the code; shared helpers in `src/shared/test-utils/`: `renderWithProviders(ui, { route?, queryClient? })` and `renderApp({ route })` which renders `routes` in a memory router with all providers. Test ids only from `src/shared/test-ids.ts`.
- Modules and exports:
  - `src/shared/config/env.ts`: `parseEnv(raw: Record<string, unknown>)`, `env`
  - `src/shared/api/http.ts`: `request`, `requestNoContent`
  - `src/shared/api/api-error.ts`: `ApiError`, `getUserMessage`
  - `src/app/api.ts`: `fetchStoreName(): Promise<string>`
  - `src/features/catalog/api.ts`: `fetchProducts(query: { type?: ProductType; search?: string }): Promise<Product[]>`
  - `src/features/wishlist/api.ts`: `fetchWishlist(): Promise<Product[]>`, `addToWishlist(productId: number): Promise<Product>`, `removeFromWishlist(productId: number): Promise<void>`
  - `src/features/wishlist/use-wishlist.ts`: `useWishlist`, `useWishlistIds`, `useWishlistToggle`
  - `src/shared/notifications/index.ts`: `NotificationsProvider`, `useNotify`
  - `src/shared/ui/index.ts`: `ProductCard`, `PriceTag`, `WishlistToggleButton`, `ProductGrid`, `LoadingGrid`, `ErrorState`, `EmptyState`
  - `src/app/routes.tsx`: `routes`; `src/app/App.tsx`: `App`; `src/app/ErrorBoundary.tsx`: `ErrorBoundary`
- Component and page tests mock the feature API modules and `src/app/api.ts`; the HTTP layer is tested with a stubbed `fetch`.

## Acceptance criteria

| ID    | Criterion                                                                                                                                                                                                                                                                                        | Verified by |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| AC-1  | `parseEnv` defaults `VITE_API_URL` to `http://localhost:3000/api` and throws naming the variable for `not-a-url` and `ftp://x.y`.                                                                                                                                                                | test        |
| AC-2  | HTTP layer: valid 2xx → parsed data; 2xx failing the schema → `INVALID_RESPONSE`; non-2xx with an ApiError body → `ApiError` with that status, code, message and details; non-2xx with a non-JSON body → `INTERNAL_ERROR` with the status; network failure → `NETWORK_ERROR`; 204 → `undefined`. | test        |
| AC-3  | `getUserMessage` returns the texts from task 2 for each code, the generic text for other codes and non-`ApiError` values, and never the server's message.                                                                                                                                        | test        |
| AC-4  | Layout: store name in the header; `Product Library` when the store request fails; nav links; wishlist link named `Wishlist, 2 items` / `Wishlist, 1 item`; skip link moves focus target to `main`.                                                                                               | test        |
| AC-5  | Catalog renders `h1` `Products` and every product as a list item with its name as `h2`, type, price as `$79.99`, an image with `alt` = name, and a wishlist toggle.                                                                                                                              | test        |
| AC-6  | Choosing `Books` updates the URL to `?type=Books` and requests `{ type: 'Books' }`; typing a search updates `?search=` after the debounce and requests it; opening `/?type=Books&search=code` initialises the controls and the request; `/?type=Toys` is treated as All.                         | test        |
| AC-7  | Loading shows skeletons; an error shows the user message with `Try again`, which refetches; no results shows `No products found` and `Clear filters`, which clears the URL query; the live region announces `10 products` / `1 product`.                                                         | test        |
| AC-8  | `WishlistToggleButton` exposes the names and `aria-pressed` states from task 5 and calls `onToggle` on click and on keyboard activation.                                                                                                                                                         | test        |
| AC-9  | Add is optimistic: the toggle is pressed and the header count updates before the request resolves; a 500 rolls back and shows the user message in a notification; a 409 keeps it pressed with no error notification.                                                                             | test        |
| AC-10 | Remove is optimistic in the same way; a 404 `NOT_IN_WISHLIST` keeps it unpressed with no error notification.                                                                                                                                                                                     | test        |
| AC-11 | With two overlapping toggles, the wishlist is refetched once, after the last mutation settles.                                                                                                                                                                                                   | test        |
| AC-12 | `/wishlist` shows `h1` `Wishlist` and the items; removing one updates the list optimistically; empty → `Your wishlist is empty` with `Browse products` linking to `/`; error → user message with `Try again`.                                                                                    | test        |
| AC-13 | An unknown route shows `h1` `Page not found` and a link home.                                                                                                                                                                                                                                    | test        |
| AC-14 | `document.title` is `Products`, `Wishlist` and `Page not found` on the respective pages.                                                                                                                                                                                                         | test        |
| AC-15 | A render error inside a page shows `Something went wrong` and a `Reload` button instead of a blank screen.                                                                                                                                                                                       | test        |
| AC-16 | MUI v9 rules and accessibility rules from the `mui-v9` skill are followed (removed APIs, landmarks, heading order, image rules, visible focus).                                                                                                                                                  | review      |
| AC-17 | Definition of done from CLAUDE.md; `pnpm dev` serves the app against the real backend.                                                                                                                                                                                                           | command     |

## Out of scope

Virtualization, pagination, Playwright/axe e2e, i18n, dark mode.

## Amendments

- Root `engines.node` becomes `>=22.22.0` because React Router 8 requires Node 22.22+; `.nvmrc` stays `22`.

## Amendments from the audit

Acceptance criteria added after the audit (`audit.md`). They extend AC-1 to AC-17; where an amendment changes an earlier criterion, the amendment wins.

| #     | Criterion                                                                                                                                                                                                                                         | Verified by |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| AC-18 | Typing `clean code` with a pause longer than the debounce after `clean ` keeps exactly what the user typed in the field, spaces included; the URL and the request get the trimmed value.                                                          | test        |
| AC-19 | The search field has `maxLength` equal to a shared `SEARCH_MAX_LENGTH` (100) exported from `@catalog/shared` and used by `ProductQuerySchema`; a URL search longer than 100 characters is clamped to its first 100 characters before the request. | test        |
| AC-20 | An error thrown while rendering the layout shows the app fallback (`Something went wrong`, `Reload`) through the root route's `errorElement`.                                                                                                     | test        |
| AC-21 | Wishlist mutations run one at a time (`scope: { id: 'wishlist' }`): the second request starts only after the first settles, and rolling back a failed toggle does not undo a different, successful toggle.                                        | test        |
| AC-22 | `request` and `requestNoContent` forward an `AbortSignal` to `fetch`; queries pass React Query's signal.                                                                                                                                          | test        |
| AC-23 | When the wishlist request fails, the nav link shows no count (accessible name `Wishlist`) and one error notification with the user message.                                                                                                       | test        |
| AC-24 | The error fallback title is an `h1`; the loading region contains visually hidden text `Loading products`.                                                                                                                                         | test        |
| AC-25 | After removing an item on the wishlist page, focus moves to the `Wishlist` heading.                                                                                                                                                               | test        |
| AC-26 | `parseEnv` treats an empty `VITE_API_URL` as unset, strips a trailing slash, and throws naming the variable when it is missing in production mode.                                                                                                | test        |
| AC-27 | Two notifications are shown one after another (the second appears after the first is dismissed); a product image that fails to load is replaced by a placeholder with role `img` and the product name as its label.                               | test        |

### Non-behavioural fixes (implement phase, verified by review)

- `ErrorBoundary` logs errors in `componentDidCatch` through one `reportError` function — the only allowed `console.error`.
- `features/wishlist/index.ts` is the public entry point of the wishlist feature; catalog and layout import from it only.
- Catalog uses the shared `ProductQuery` type instead of hand-written copies.
- Upgrade `zod` to `^4.6.6` or later in every package (security advisory).
- `referrerPolicy="no-referrer"` on product images.
- `NETWORK_ERROR` keeps the original error as `cause`.
- Theme spacing instead of the hard-coded `280px`.
- Grid constants are exported through `ProductGrid/index.ts`.
- The `shared/hooks/` folder is recorded in `decisions.md`.
