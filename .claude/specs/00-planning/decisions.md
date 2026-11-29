# 00 — Planning decisions

Decisions taken while planning the solution, before any code was written.

## Scope

- **Context:** the brief asks for about one hour and values well-structured code for fewer features over rushed completeness.
- **Choice:** core requirements plus all four listed extensions (they are small and explicitly named), built to production standards. Explicitly out of scope: list virtualization, pagination, Playwright/axe e2e, persistence, auth, OpenAPI. They are listed as next steps in the README.
- **Reason:** keeps the solution explainable and easy to extend in the live-coding part of the interview. Virtualization for 10 items would be premature and would hurt accessibility and testability.

## Supply-chain review of the scaffold

- The downloaded scaffold was reviewed before running anything: install scripts, lockfile sources and versions (including packages hit by the 2025 npm compromises), config files, sources and the prebuilt `apps/frontend/dist` bundle. Nothing suspicious was found.
- `apps/frontend/dist` is a build artifact and is not committed.

## Shared contracts

- **Choice:** a `packages/shared` workspace package with zod schemas, inferred types and error codes, consumed by both apps.
- **Alternatives:** types only on the frontend; schemas only on the backend; generating types from OpenAPI.
- **Reason:** one source of truth for validation and types on both sides. Cost: a dual ESM/CJS build because the backend is CommonJS and the frontend is ESM.

## API design

- Filtering and search happen on the server: `GET /products?type&search`.
- List responses use an `{ items }` envelope so pagination metadata can be added without breaking clients.
- `GET /wishlist` returns full products, not ids, so the client does not join data.
- Unknown `type` → 400 `VALIDATION_ERROR` for predictable behaviour.
- Product types are a zod enum in shared, and `products.json` is validated against it at startup. Trade-off: a new type needs a schema change.
- Duplicate add → 409 `ALREADY_IN_WISHLIST`, as the brief asks. An idempotent `PUT /wishlist/:productId` was considered and documented as an alternative.
- One global in-memory wishlist: the brief has no users. The repository sits behind an interface so persistence can be swapped in.
- Unified error shape `{ statusCode, code, message, details? }`; 5xx responses never expose internals.

## Configuration

- Environment variables validated with zod at startup on the backend (`@nestjs/config`) and at module load on the frontend, with local defaults so the app runs without a `.env` file.

## Frontend

- TanStack Query for server state; optimistic wishlist updates with rollback. "Already in the desired state" errors (409 on add, 404 on remove) do not roll back.
- React Router: the wishlist has its own URL; filter and search live in the URL query.
- Material UI v9 rules captured in the `mui-v9` skill; no direct Emotion imports because MUI plans to drop Emotion.
- Accessibility from the start: roles and accessible names first; `data-testid` only where no role or name exists.
- Page-level load failures render inline with a retry; action failures show a snackbar.

## Tooling

- `engines.node` corrected to `^20.19.0 || >=22.13.0` because ESLint 10 and Vite 8 require it.
- CI on GitHub Actions runs format check, lint, typecheck, tests and build.
- AI workflow: Claude Code implements one step at a time from its spec, never commits and stops with a report; a separate session audits each step with the `audit` skill; the author reviews and commits.

## Development workflow

- Spec-driven: each step starts with a spec whose acceptance criteria have ids (AC-n); tests are written from the spec first and committed; production code is written afterwards to make them pass. When a test fails, the code is fixed, not the test.
- Roles are Claude Code subagents: test-writer (opus), implementer (sonnet, cheaper for the bulk of code generation), and three read-only auditors (opus) for security, code quality and architecture.
- File boundaries are enforced by a PreToolUse hook (.claude/hooks/guard-paths.sh): the implementer cannot edit tests and the test-writer cannot edit production code. The quality auditor also checks git diff on test files as a backstop.
- Tests and implementation are committed separately, so the history shows the spec → tests → code order.
