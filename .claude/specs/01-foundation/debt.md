# 01-foundation — debt

Items deliberately deferred, with the reason and the suggested follow-up.

- `apps/frontend/src/App.test.tsx` uses `as unknown as typeof fetch`, which CLAUDE.md forbids. Fix it in step 03, where this test is rewritten.
- CI uses `actions/checkout@v4`, `pnpm/action-setup@v4`, `actions/setup-node@v4` by tag, not pinned by SHA. Pin when hardening.
- `eslint-plugin-react-hooks` 7.0.1 reports an unmet peer for ESLint 10 on install (pre-existing). Revisit when the plugin supports ESLint 10.
- Shared ESM output uses extensionless relative imports (bundler resolution); it is only for Vite/vitest, not for plain Node ESM.
- `apps/frontend/src/App.tsx` does not check `res.ok` and does not validate the response with `StoreNameResponseSchema` — fix in step 03.
- `ProductQuerySchema` input type is `unknown` per field because of `z.preprocess`; type the URL query explicitly in step 03.
- Running one app's tests alone on a clean clone needs shared built first — document in the README in step 04.

### Deferred at step close (re-audit nits)

- R-4: some oddly formed http(s) image URLs are accepted as typed — normalise with the URL constructor if image URLs ever come from users.
- R-5: a rejected image scheme only says Invalid URL — add a specific message together with R-3.
