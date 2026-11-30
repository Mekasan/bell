# 04-readme — progress

## Done

- AC-1: prompt logged in `PROMPTS.md` under `### Step 04 — README` (a triple-backtick fence; the prompt contains only single backticks).
- AC-2: nine open final-check findings appended to `03-frontend/debt.md` under "Open (from the final check, deferred at step close)", worded from `03-frontend/audit.md` › "Final check".
- AC-3 to AC-13: `README.md` rewritten. The error example is a real response captured during verification.
- AC-14: verified in a fresh clone (see below). No instruction needed a fix.
- AC-15: `pnpm format:check` passes.

## Verification (fresh clone in the session scratchpad, README copied in)

| Step                                       | Result                                                                                    |
| ------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Node / pnpm                                | Node 22.22.0; `corepack enable` → pnpm 9.12.0                                             |
| `pnpm install`                             | Done in 57 s; `packages/shared/dist` absent afterwards (clean clone, as the README notes) |
| `pnpm test`                                | shared 150 / 6 files, backend 153 / 18, frontend 148 / 18 — 451 passed                    |
| `pnpm build`                               | shared, backend, frontend built, no warnings                                              |
| `pnpm dev`                                 | shared watch, backend and frontend start with 0 errors                                    |
| `GET http://localhost:5173/`               | 200, the app's HTML                                                                       |
| `GET http://localhost:3000/api/products`   | 200 `{ "items": [...] }` with 10 products                                                 |
| `GET /api/products?type=Books&search=java` | 200, the matching book                                                                    |
| `GET /api/products?type=Toys`              | 400 `VALIDATION_ERROR` (used as the README example)                                       |
| CORS from `http://localhost:5173`          | `Access-Control-Allow-Origin: http://localhost:5173`                                      |
| Stop                                       | dev processes killed, ports 3000 and 5173 free, temporary clone removed                   |

## Deviations from plan

- Time spent reports both the raw first-to-last commit span and the two active sessions (see `decisions.md`).
