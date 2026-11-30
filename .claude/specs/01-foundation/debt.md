# 01-foundation — debt

Items deliberately deferred, with the reason and the suggested follow-up.

- CI uses `actions/checkout@v4`, `pnpm/action-setup@v4`, `actions/setup-node@v4` by tag, not pinned by SHA. Pin when hardening.
- `eslint-plugin-react-hooks` 7.0.1 reports an unmet peer for ESLint 10 on install (pre-existing). Revisit when the plugin supports ESLint 10.
- Shared ESM output uses extensionless relative imports (bundler resolution); it is only for Vite/vitest, not for plain Node ESM.
- Running one app's tests alone on a clean clone needs shared built first — document in the README in step 04.

### Deferred at step close (re-audit nits)

- R-4: some oddly formed http(s) image URLs are accepted as typed — normalise with the URL constructor if image URLs ever come from users.
- R-5: a rejected image scheme only says Invalid URL — add a specific message together with R-3.

## Resolved

- Resolved in step 03: `apps/frontend/src/App.test.tsx` and its `as unknown as typeof fetch` cast were removed; the frontend tests stub `fetch` without the cast.
- Resolved in step 03: the scaffold `App.tsx` store-name fetch was replaced by the API client, which checks `res.ok` and validates every response with its shared schema (`StoreNameResponseSchema` for the store name).
- Resolved in step 03: the URL query is typed explicitly instead of relying on the `z.input` of `ProductQuerySchema` (whose fields are `unknown` because of `z.preprocess`).
