# Product Catalog — agent guide

## Context

Take-home exercise: product catalog with wishlist. Monorepo with a NestJS backend, a React + Vite + Material UI v9 frontend and shared zod contracts.
The bar is production-ready, PR-quality code with a deliberately limited scope. Reviewers will read this repository, including this file, the agents, the skills and the prompts log.

## Workflow (spec-driven, mandatory)

Every step goes through phases. Each phase is started by its own prompt; never start the next phase or step on your own.

1. **Spec** — `.claude/specs/<step>/plan.md` with numbered acceptance criteria (`AC-1`, `AC-2`, …) and the edge cases to cover. The spec is the source of truth.
2. **Tests** — the `test-writer` subagent writes tests from the spec only. They must fail for the right reason (missing behaviour), not because the tests are broken. The human commits them.
3. **Implement** — the `implementer` subagent writes production code until all tests pass. Tests are read-only in this phase: when a test fails, fix the code. If a test contradicts the spec, stop and report; do not change it.
4. **Audit** — `security-auditor`, `quality-auditor` and `architecture-auditor` review the step in parallel. Their findings are merged into `.claude/specs/<step>/audit.md`.
5. **Fix** — findings are fixed by the `implementer`. Tests stay read-only unless the prompt explicitly reopens the tests phase.

Rules for every phase:

- Never commit, push, stash or otherwise change git state. The human reviews and commits.
- Each step folder holds `plan.md` (spec), `progress.md` (done, deviations), `decisions.md` (decision, context, options, choice, reason), `debt.md` (deliberately deferred items) and `audit.md` (merged audit). Keep them current.
- At the end of a phase: run the checks relevant to the phase, update the step files, then STOP and report: files created/changed, decisions, deviations and why, check results, open questions.
- If the spec is ambiguous, pick the most conservative option, record it in `decisions.md` and under "Deviations" in `progress.md`, and continue. Stop early only if it blocks the phase.
- Do not add dependencies the spec does not list without justifying them in the report.
- `PROMPTS.md` logs every prompt. When a prompt tells you to log it, append it under the given heading exactly as instructed; never rewrite earlier entries.

## Commands (run from repo root)

| Command             | Purpose                                  |
| ------------------- | ---------------------------------------- |
| `pnpm install`      | Install workspace dependencies           |
| `pnpm dev`          | Run shared (watch), backend and frontend |
| `pnpm format:check` | Prettier check                           |
| `pnpm lint`         | ESLint across workspaces                 |
| `pnpm typecheck`    | `tsc --noEmit` across workspaces         |
| `pnpm test`         | Vitest across workspaces                 |
| `pnpm build`        | Build all workspaces                     |

**Definition of done for a step:** all acceptance criteria met; `format:check`, `lint`, `typecheck`, `test` and `build` green from the repo root without unexplained warnings; `pnpm dev` starts both apps; audit has no blocker or major findings.

## Architecture

```
packages/shared   zod schemas + inferred types + error codes. Single source of truth for API contracts. Only runtime dependency: zod.
apps/backend      NestJS. Feature modules: products, wishlist; infrastructure: config, common (pipes, exceptions, filter).
apps/frontend     React. app/ (providers, router, theme, layout), features/ (catalog, wishlist), shared/ (api, ui, config, notifications, test-utils).
```

## API contract

All routes are prefixed with `/api`. Every error response has the shape `ApiError`:
`{ statusCode: number, code: ErrorCode, message: string, details?: { path: string, message: string }[] }`.

| Method | Path                        | Success                    | Errors                                                                     |
| ------ | --------------------------- | -------------------------- | -------------------------------------------------------------------------- |
| GET    | `/store-name`               | 200 `{ name }`             | —                                                                          |
| GET    | `/products?type&search`     | 200 `{ items: Product[] }` | 400 `VALIDATION_ERROR` (unknown type, search > 100 chars)                  |
| GET    | `/wishlist`                 | 200 `{ items: Product[] }` | —                                                                          |
| POST   | `/wishlist` `{ productId }` | 201 `{ item: Product }`    | 400 `VALIDATION_ERROR`, 404 `PRODUCT_NOT_FOUND`, 409 `ALREADY_IN_WISHLIST` |
| DELETE | `/wishlist/:productId`      | 204                        | 400 `VALIDATION_ERROR`, 404 `NOT_IN_WISHLIST`                              |
| any    | unknown route               | —                          | 404 `NOT_FOUND`                                                            |
| any    | unexpected failure          | —                          | 500 `INTERNAL_ERROR` (generic message, details only in server log)         |

Assumptions: one global in-memory wishlist (no users in scope); filtering and search happen on the server; search is a case-insensitive substring match on `name`.

## Code standards

- TypeScript strict. No `any`, no `@ts-ignore`, no `as unknown as`, no non-null assertions (the React root element is the only exception).
- Types come from shared zod schemas via `z.infer`. Never duplicate a contract type by hand.
- Small, focused functions and components with clear names. Named exports.
- Errors never fail silently. Backend: unified `ApiError` shape, internals only in logs. Frontend: `ApiError` mapped to user-friendly text; page-level load failures render inline with a retry, action failures show a snackbar.
- No `console.log`. Use Nest `Logger` on the backend.
- Accessibility is part of done, not a follow-up.

## Agents and skills

| Agent                  | Model  | Role                                                                           |
| ---------------------- | ------ | ------------------------------------------------------------------------------ |
| `test-writer`          | opus   | Tests from the spec; may only touch test files                                 |
| `implementer`          | sonnet | Production code until tests pass; may not touch test files                     |
| `security-auditor`     | opus   | Read-only security review                                                      |
| `quality-auditor`      | opus   | Read-only review of checks, edge cases, code quality, tests and test integrity |
| `architecture-auditor` | opus   | Read-only review of spec adherence, contract and architecture                  |

File boundaries for `test-writer` and `implementer` are enforced by `.claude/hooks/guard-paths.sh`.

Skills: `mui-v9` for any frontend UI code, theme or styling; `testing` for any test.
Before using a Material UI component API you are not certain about in v9, query the `mui-mcp` MCP server (`useMuiDocs`, then fetch the relevant page). Do not rely on memory of v5–v7 APIs.
