# 03-frontend — debt

Items deliberately deferred, with the reason and the suggested follow-up.

## Resolved

- **Root `engines` allows Node versions React Router 8 does not support.** `package.json` declared `^20.19.0 || >=22.13.0`; `react-router@8` requires `>=22.22.0`. Resolved in the implement phase by the plan amendment: root `engines.node` is `>=22.22.0`; `.nvmrc` stays `22` (see `decisions.md` › "Implement phase: Node engine range").

## Open (from the audit)

- **No Content-Security-Policy for the frontend.** MUI (Emotion) injects inline styles, so a strict `style-src` needs a nonce or hash setup. Follow-up: define a CSP compatible with MUI inline styles (Emotion nonce via `CacheProvider`) and serve it from the hosting layer.
- **Dev-only advisories in `vite`, `vitest` and `happy-dom`.** They affect the dev server and the test environment, not the production bundle. Follow-up: upgrade when patched releases fit the current majors, and re-run `pnpm audit`.
- **Subagents do not get project MCP servers.** The implementer cannot query `mui-mcp` for MUI v9 APIs. Follow-up: add `mcpServers` to the `implementer` agent frontmatter.
- **The UI is not checked in a real browser by an agent.** Tests run in happy-dom. Follow-up: the author checks the UI in a browser (layout, focus, snackbars, image fallback) before the demo.

## Open (from the audit fixes)

- **A removed product restored after a failed removal can sit at a different index** if the list changed in between; the final refetch corrects the order.

## Open (from the final check, deferred at step close)

- **Visually hidden text `sx` values.** In `LoadingGrid`, `sx` turns `width: 1` / `height: 1` into `100%` and `margin: -1` into `-8px`; `clip` still hides the text. Follow-up: use string values (`'1px'`, `'-1px'`).
- **Rollback order for a product no longer in the cache.** A removal whose product is already gone from the cache records index `-1`; if it fails, rollback re-inserts the product before the last item. The final refetch corrects the order. Follow-up: treat `index < 0` as unknown and append.
- **Production advisories in Express/Multer dependencies (`proxy-addr`, `multer`, `body-parser`, `qs`).** Follow-up: run `pnpm audit --prod` and upgrade Nest/Express when patched versions are available.
- **A wishlist load failure on `/wishlist` notifies later on another page.** The inline error is shown on `/wishlist`, and a snackbar for the same failure appears once the user moves to another page. Follow-up: mark the error as notified on `/wishlist` too.
- **Duplicate accessible name on the loading region.** The `role="status"` region has both `aria-label` and hidden text `Loading products`, so it may be announced twice. Follow-up: drop `aria-label` (AC-24 requires the hidden text).
- **`reportError` shadows `window.reportError`.** Follow-up: rename it to `logRenderError`.
- **A request cancelled while reading the body is reported as `INVALID_RESPONSE`.** React Query discards cancelled results, so users see nothing today. Follow-up: rethrow `AbortError` in `readJson`.
- **Only one trailing slash is stripped from `VITE_API_URL`.** Follow-up: strip all trailing slashes (`/\/+$/`).
- **The old `zod` 4.3.6 stays in the lockfile through a dev-only lint plugin.** No production code uses it. Follow-up: drop it when the plugin updates its `zod` dependency.
