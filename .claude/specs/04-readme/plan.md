# 04-readme — plan

Documentation-only step: rewrite `README.md` for a reviewer and close the bookkeeping from step 03. No production or test code changes.

## Acceptance criteria

- **AC-1** The prompt is logged in `PROMPTS.md` under `### Step 04 — README`, verbatim, in a fenced `text` block longer than any backtick run inside.
- **AC-2** The open step-03 final-check findings are in `.claude/specs/03-frontend/debt.md`, each with a one-line follow-up: visually hidden text `sx` values; rollback order for a product no longer in the cache; production advisories in express/multer dependencies (proxy-addr, multer, body-parser, qs); a wishlist load failure on `/wishlist` notifies later on another page; duplicate accessible name on the loading region; `reportError` shadows `window.reportError`; a request cancelled while reading the body is reported as `INVALID_RESPONSE`; only one trailing slash is stripped from `VITE_API_URL`; the old zod 4.3.6 in the lockfile through a dev-only lint plugin.
- **AC-3** `README.md` has these sections, in order: Overview; Quick start; Configuration; API; Architecture; Key decisions and trade-offs; Assumptions; Testing; What I would improve with more time; How I worked with AI; Time spent; Original brief.
- **AC-4** Quick start states Node `>=22.22.0` (React Router 8), pnpm via `corepack enable`, install, `pnpm dev`, the URLs and every root script, and that `pnpm test` / `pnpm typecheck` build the shared package first, so app scripts run from the root on a clean clone.
- **AC-5** Configuration lists every variable of both `.env.example` files with its default.
- **AC-6** API has the endpoint table with status codes and the `ApiError` shape with one example.
- **AC-7** Architecture has the folder tree with one line per area and why (dual ESM/CJS shared build, backend feature modules with a repository interface, frontend app/features/shared).
- **AC-8** Key decisions cover: server-side filtering; `{ items }` envelope; 409 vs idempotent PUT; optimistic updates with per-item rollback and no rollback for "already in the desired state"; serialised wishlist mutations; unified error format with fixed user-facing messages; request-body error handling and helmet; direct backend URL with CORS instead of a Vite proxy; no virtualization or pagination for 10 items; links to `.claude/specs/*/decisions.md`.
- **AC-9** Assumptions: single global in-memory wishlist; USD prices; `image` field present though not in the brief; unknown product type is 400; new types need a schema change.
- **AC-10** Testing: the spec → tests → code workflow, coverage areas, test counts from the current run, and that tests were checked against deliberately broken implementations.
- **AC-11** Improvements list the items from the prompt and link to the `debt.md` files.
- **AC-12** "How I worked with AI" is two or three sentences linking `PROMPTS.md` and `.claude/`, without repeating `PROMPTS.md`.
- **AC-13** Time spent is derived from git commit timestamps, marked approximate, notes planning before the first commit, and says in one sentence why it exceeds the suggested hour.
- **AC-14** The Quick start is verified in a fresh clone (install, test, build, `pnpm dev`, frontend and `GET /api/products` respond, stop); any instruction that fails is fixed; the temporary directory is removed.
- **AC-15** `pnpm format:check` passes from the repo root.

## Edge cases

- A clean clone has no `packages/shared/dist`: running an app script alone before a root script fails to resolve `@catalog/shared`.
- `.env` files are optional: the defaults match `.env.example`.
- Ports 3000 and 5173 may be taken by the working copy during verification; stop anything else before running the clone.
