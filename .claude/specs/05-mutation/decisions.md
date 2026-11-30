# 05-mutation — decisions

## Stryker 10.1.1 with vitest 4

- **Context:** the prompt requires checking the runner's vitest range before installing.
- **Finding:** `@stryker-mutator/vitest-runner@10.1.1` (released 23 Oct 2026) declares the peer `vitest >=2.0.0`; we use vitest 4.1.4. Engines `node >=22.0.0`; we require `>=22.22.0`.
- **Choice:** install `@stryker-mutator/core` and `@stryker-mutator/vitest-runner` at exactly 10.1.1 (the runner pins core to the same version) as dev dependencies of `packages/shared` and `apps/backend`, where the configs live and the `stryker` binary runs. Not at the root: nothing at the root mutates code.

## Not part of CI or `pnpm test`

- **Context:** the prompt asks to keep mutation testing out of CI and `pnpm test` and to record why.
- **Measured runtime (11 workers, full run):** shared about 25 s; backend 4 min 27 s, because every backend mutant re-runs the HTTP tests that boot a Nest app. `pnpm test` takes a few seconds per package.
- **Choice:** a separate opt-in `pnpm mutation` script. Incremental mode makes reruns after small changes fast (all results reused: about 1 min for both, mostly startup).
- **Reason:** a quality signal measured in minutes does not belong in the fast feedback loop. `thresholds.break` still fails the script if the score drops, so it can be added to a scheduled or pre-release CI job later (see `debt.md`).

## Configuration format: `stryker.config.json`

- **Options:** `stryker.config.mjs` with a JSDoc type; `stryker.config.json` with the `$schema` shipped by core.
- **Choice:** JSON with `$schema`.
- **Reason:** editor validation without a type import from `@stryker-mutator/api` (not a direct dependency), and no new `.mjs` file outside the packages' lint globs.

## Explicit `plugins` entry

- **Context:** the first run failed with `Cannot find TestRunner plugin "vitest"`. Stryker's default plugin list is `@stryker-mutator/*`, resolved next to core; with pnpm's isolated store, core's directory does not contain the runner.
- **Choice:** `"plugins": ["@stryker-mutator/vitest-runner"]`, resolved from the package, where pnpm links it.

## Temp directory stays `.stryker-tmp`

- **Context:** I first put the sandbox under `reports/.stryker-tmp` to keep all generated output in one folder. The dry run then failed with `Failed to load tsconfig … Tsconfig not found`: Stryker rewrites the relative `extends: "../../tsconfig.base.json"` assuming the sandbox is two levels below the package (`.stryker-tmp/sandbox-x`); one more level breaks the rewrite.
- **Choice:** keep Stryker's default `tempDirName` (`.stryker-tmp`, removed after each run) and gitignore it; reports and the incremental file go to `reports/`.
- **Alternative rejected:** `inPlace: true` mutates the real source files and leaves them mutated if the run is killed.

## Mutate globs and "type-only files"

- **Choice:** shared mutates `src/**/*.ts` minus `*.test.ts`; backend mutates `src/**/*.ts` minus `*.spec.ts`, `src/test-utils/**` and `src/main.ts`.
- **Type-only files:** none exist. Every module exports runtime values (schemas, constants, classes) next to its types; `packages/shared/src/index.ts` is a barrel of re-exports and yields no mutants. A `!src/**/*.d.ts` pattern made Stryker warn "did not exclude any files", so it was removed rather than shipping a warning.
- `products.json` is not TypeScript and is not mutated.

## Reporters

- `clear-text` (survivors and the score table in the terminal) and `html` at `reports/mutation/index.html`, as the prompt asks. The `progress` reporter was dropped: it is not requested and downgrades itself with a notice in a non-interactive shell.
- Thresholds `high: 90`, `low: 80` only colour the report; `break` is the gate.

## `thresholds.break`

- shared: score 94.83 → `break: 90`. backend: score 85.90 → `break: 85`.
- **Risk recorded:** 41 backend mutants are detected by timeout (mostly in `env.schema.ts` and `app.setup.ts`). On a much slower or overloaded machine a timeout could turn into a different status; the margin above 85 is 0.90 points (about 2 mutants). If that happens, the fix is to close test gaps from `progress.md`, not to lower `break`.

## Ignored paths

- `reports` and `.stryker-tmp` added to `.gitignore` and `.prettierignore` (Prettier 3 also reads `.gitignore`; listing them keeps `.prettierignore` explicit like its other entries). ESLint and vitest only look at `src/**`, so they need no change.

## Closing the mutation gaps: tests that pass against current code

This phase adds tests for behaviour that already exists and is correct. Unlike a normal tests phase, the new tests must pass against the current code; their purpose is to kill the class (b) mutants listed in progress.md. No production code changes.

## Forced rerun after the gap tests

- **Context:** the first incremental `pnpm mutation` after the new tests reused 57 of 58 shared results and still reported shared 34 and 35 as Survived. Stryker could not attribute those static mutants (`ProductSchema` is built at module load) to the new tests, so it kept the old status.
- **Choice:** rerun both packages with `stryker run --force`. Shared 34 and 35 are then killed. The scores in `progress.md` and the README come from the forced runs.
- **Note for later:** after adding tests for static mutants, run `pnpm exec stryker run --force` in the package; plain incremental mode can underreport.

## Thresholds after closing the gaps

- shared 100.00 → `break: 100`; backend 97.80 → `break: 95` (rounded down to 5, as before).
- **Risk:** shared has no margin. Any new mutant that survives, even an equivalent one, fails the script. The fix is then a test or a recorded `// Stryker disable` with a reason, not lowering `break` silently.
- **Mutant 88** (`error === null` → `false`) is equivalent in practice (Express never calls an error handler with `null`). Its status flips between Timeout and Survived with machine load. With 4 known class (a) survivors plus 88, the backend floor is 221/227 = 97.36%, which is still above 95.

## Shared `break` lowered to 95

- **Context:** prompt `### Step 05 — Threshold adjustment`. Shared scored 100.00 with `break: 100` (see "Thresholds after closing the gaps").
- **Choice:** shared `break: 95`; backend stays at 95.
- **Reason:** A break threshold of 100 leaves no room for a future equivalent mutant; 95 keeps the guard while avoiding false failures.
- **Supersedes** the shared value and the "no margin" risk in "Thresholds after closing the gaps". 95 is no longer "score rounded down to 5" for shared; it is a floor shared by both packages.
