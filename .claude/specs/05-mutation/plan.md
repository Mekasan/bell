# 05-mutation — plan

Tooling-only step: mutation testing with Stryker for `packages/shared` and `apps/backend`. No production or test code changes.

## Acceptance criteria

- **AC-1** The prompt is logged in `PROMPTS.md` under `### Step 05 — Mutation testing`, verbatim, in a fenced `text` block longer than any backtick run inside.
- **AC-2** The README no longer claims server-side filtering "scales"; it says: "Filtering on the server keeps the client simple and is where database filtering and pagination would go later." The change is recorded in `.claude/specs/04-readme/decisions.md`.
- **AC-3** `.claude/specs/05-mutation/` holds `plan.md`, `progress.md`, `decisions.md` and `debt.md`.
- **AC-4** `@stryker-mutator/core` and `@stryker-mutator/vitest-runner` are dev dependencies where they run, after checking that the runner's supported vitest range includes vitest 4. If it does not, stop and report; nothing is downgraded.
- **AC-5** Stryker is configured for `packages/shared` and `apps/backend`:
  - mutates only production source (`src/**/*.ts`), excluding tests, test-utils, `main.ts` and type-only files;
  - uses each package's existing vitest config;
  - incremental mode, with the incremental file in a gitignored location;
  - HTML and clear-text reporters, reports under a gitignored `reports/` folder.
- **AC-6** Each of the two packages has a `mutation` script; the root `mutation` script builds shared, then runs shared, then backend.
- **AC-7** Mutation testing is not part of CI or `pnpm test`; the reason (runtime) is in `decisions.md`.
- **AC-8** If the backend cannot run under Stryker because of the SWC decorator transform, only shared runs and the blocker is in `debt.md`.
- **AC-9** After a run, `thresholds.break` in each config is the achieved score rounded down to the nearest 5.
- **AC-10** Every surviving and no-coverage mutant is listed in `progress.md`, classified as (a) equivalent, with a one-line reason, or (b) a real test gap, with the untested behaviour. No tests are written or changed.
- **AC-11** `README.md` has a "Mutation testing" section under Testing: how to run it, the score per package, the survivors, and that frontend mutation testing is listed under improvements.
- **AC-12** `format:check`, `lint`, `typecheck`, `test` and `build` pass from the repo root.

## Edge cases

- pnpm's isolated `node_modules`: Stryker's default plugin glob may not find the runner next to core.
- Both packages' `tsconfig.json` extend `../../tsconfig.base.json`, which lies outside the Stryker sandbox.
- The backend's vitest config replaces Vite's transform with SWC for decorator metadata; the instrumented code must still go through it.
- Mutants that make a test hang are reported as timeouts and count as detected; a slower machine could change their status.
- Generated reports and the Stryker temp directory must not be picked up by Prettier, ESLint, vitest or git.
