# 01-foundation — debt

Items deliberately deferred, with the reason and the suggested follow-up.

- `apps/frontend/src/App.test.tsx` uses `as unknown as typeof fetch`, which CLAUDE.md forbids. Fix it in step 03, where this test is rewritten.
- CI uses `actions/checkout@v4`, `pnpm/action-setup@v4`, `actions/setup-node@v4` by tag, not pinned by SHA. Pin when hardening.
- `eslint-plugin-react-hooks` 7.0.1 reports an unmet peer for ESLint 10 on install (pre-existing). Revisit when the plugin supports ESLint 10.
- Shared ESM output uses extensionless relative imports (bundler resolution); it is only for Vite/vitest, not for plain Node ESM.
