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
