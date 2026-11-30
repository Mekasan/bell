# AI prompts log

Every prompt used to produce this solution, in order. Maintained by me.

## How AI was used

- **Claude (chat)** — used under my direction. First, a file-by-file review of the downloaded scaffold for scams, worms and malware before any agent or install script ran locally. Then, refining my plan. The result is `CLAUDE.md`, the skills in `.claude/skills/` and the step specs in `.claude/specs/`.
- **Claude Code** — spec-driven, with role-specific subagents: a test-writer (opus) writes tests from each step's acceptance criteria, an implementer (sonnet) writes code until they pass without touching them, and three read-only auditors (opus) review security, code quality and architecture. File boundaries are enforced by a hook. The agents never commit; I review and commit tests and code separately.

## Planning (Claude chat)

The planning conversation was in Russian. This is a short English summary, in order.

1. Required a file-by-file security review of the scaffold before any agent or install script ran locally.
2. Set the architecture and contract baseline and the frontend requirements (see Decisions below), asking Claude for stronger alternatives to choose from.
3. Reviewed the full plan for weak points and cut the scope; the removed parts are kept as interview discussion points.
4. After Step 00, switched to spec-driven development with role-separated agents (see "Where I corrected the AI").

Outcome: `CLAUDE.md`, `.claude/skills/`, `.claude/specs/` (including `00-planning/decisions.md`) and the step prompts below.

## Decisions I made

- **Validated inputs and config** — request parameters and config are validated with zod instead of trusting inputs or hardcoding values.
- **Shared zod schemas** — one set of schemas is the contract for both frontend and backend.
- **Unified error format** — every error has one shape, and users see friendly notifications that never expose internals.
- **Feature-based architecture** — code is grouped by feature, not by technical layer.
- **Optimistic updates with rollback** — the UI updates at once and reverts if the server rejects the change.
- **Accessibility** — part of done from the start; e2e tests use role- and attribute-based selectors instead of CSS classes.
- **Spec-driven development** — spec with acceptance criteria, then tests from the spec, then code; failing tests mean fixing the code, never the tests.
- **Role-separated agents** — a cheaper model implements, and separate agents audit security, code quality and architecture.
- **Agent acts only through prompts** — the agent performs every action through prompts and never commits; each feature folder keeps plan, progress, decisions and debt.
- **Deliberate scope cut** — the removed parts are kept as interview discussion points.

## AI contributions I accepted

- A dual ESM/CommonJS build for the shared package.
- No rollback when the server reports the desired state already exists (409 on add, 404 on remove).
- API details: the `{ items }` envelope, full products in the wishlist response, and 400 for an unknown type.
- TanStack Query and React Router.
- Enforcing the test/code boundary with a hook.
- The Material UI MCP server.

## Why the workflow is this heavy for a small task

This is deliberate. The task asks to show how I work with AI, so I used my regular pipeline as is rather than a shortened version of it.

## Where I corrected the AI

- After Step 00 I noticed the agent was not following my usual pipeline: it executed one big plan and recorded every decision in one place, without separating my decisions from its proposals. I stopped and made the split explicit, so the decisions I made and the AI proposals I accepted are listed separately above. A brand-new repo has no conventions for the agent to infer, so everything has to be stated: what to build, how, and who may touch which files. That is why I moved to spec-driven development with acceptance criteria and role-separated agents.

## Claude Code

### Step 00 — Bootstrap

````text
You are in the root of a freshly extracted take-home scaffold (pnpm monorepo: NestJS backend, React + Vite + MUI v9 frontend). Bootstrap the AI development workflow and record the baseline. Do not commit or stage anything.

1. If this directory is not a git repository, run `git init`.
2. Create every file below with exactly the content between its `=== FILE: <path> ===` and `=== END FILE ===` markers (paths are relative to the repo root; create folders as needed; do not overwrite an existing scaffold file — if a path already exists, stop and report).
3. Create the step-01 tracking files:
   - `.claude/specs/01-foundation/progress.md` with headings `# 01-foundation — progress`, `## Baseline`, `## Done`, `## Deviations from plan`;
   - `.claude/specs/01-foundation/decisions.md` with heading `# 01-foundation — decisions` and the line "Decisions taken during this step: context, options considered, choice, reason.";
   - `.claude/specs/01-foundation/debt.md` with heading `# 01-foundation — debt` and the line "Items deliberately deferred, with the reason and the suggested follow-up.".
4. Delete `apps/frontend/dist` (a prebuilt artifact shipped with the scaffold).
5. Run `corepack enable`, `pnpm install --ignore-scripts`, `pnpm test`, `pnpm lint`, `pnpm build`. Do not fix anything. Record each command's result under `## Baseline` in `.claude/specs/01-foundation/progress.md`.
6. Log this prompt in `PROMPTS.md`: append a section `### Step 00 — Bootstrap` containing this prompt verbatim in a ```text block, except replace everything from the first `=== FILE:` marker to the last `=== END FILE ===` marker with the single line `[file contents omitted — see the committed files: CLAUDE.md, .mcp.json, .claude/skills/*, .claude/specs/00-planning/decisions.md, .claude/specs/01-foundation/plan.md, PROMPTS.md]`.
7. Run `pnpm exec prettier --check CLAUDE.md PROMPTS.md ".claude/**/*.md"`; if it reports issues, run it with `--write`.

Then stop and report:
- files created;
- baseline results;
- anything unexpected;
- the exact commands for me to commit in two commits: first the untouched scaffold (everything except CLAUDE.md, PROMPTS.md, .mcp.json and .claude/, and without apps/frontend/dist), then the workflow files.

[file contents omitted — see the committed files: CLAUDE.md, .mcp.json, .claude/skills/*, .claude/specs/00-planning/decisions.md, .claude/specs/01-foundation/plan.md, PROMPTS.md]
````

### Workflow switch — spec-driven multi-agent

```text
Switch the repo to the spec-driven multi-agent workflow. Do not commit or stage anything.

1. Overwrite or create every file below with exactly the content between its `=== FILE: <path> ===` and `=== END FILE ===` markers (paths relative to the repo root; create folders as needed). Existing files with these paths are meant to be replaced.
2. Make `.claude/hooks/guard-paths.sh` executable.
3. Delete the folder `.claude/skills/audit` (replaced by the three auditor agents).
4. Append to `.claude/specs/00-planning/decisions.md` a section:
   "## Development workflow" with these bullets:
   - "Spec-driven: each step starts with a spec whose acceptance criteria have ids (AC-n); tests are written from the spec first and committed; production code is written afterwards to make them pass. When a test fails, the code is fixed, not the test."
   - "Roles are Claude Code subagents: test-writer (opus), implementer (sonnet, cheaper for the bulk of code generation), and three read-only auditors (opus) for security, code quality and architecture."
   - "File boundaries are enforced by a PreToolUse hook (.claude/hooks/guard-paths.sh): the implementer cannot edit tests and the test-writer cannot edit production code. The quality auditor also checks git diff on test files as a backstop."
   - "Tests and implementation are committed separately, so the history shows the spec → tests → code order."
5. Verify the hook: pipe sample PreToolUse JSON into `.claude/hooks/guard-paths.sh` with `CLAUDE_PROJECT_DIR` set to the repo root and confirm: mode `code` denies `apps/backend/src/app.service.spec.ts` and allows `apps/backend/src/app.service.ts`; mode `tests` denies `apps/backend/src/app.service.ts` and allows `packages/shared/src/catalog.test.ts`; both allow `.claude/specs/01-foundation/progress.md`.
6. Confirm Claude Code lists the five agents (`test-writer`, `implementer`, `security-auditor`, `quality-auditor`, `architecture-auditor`) with the models from their frontmatter.
7. Log this prompt: append to PROMPTS.md a section `### Workflow switch — spec-driven multi-agent` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside), except replace everything from the first `=== FILE:` marker to the last `=== END FILE ===` marker with the single line `[file contents omitted — see the committed files: CLAUDE.md, .claude/agents/*, .claude/hooks/guard-paths.sh, .claude/specs/01-foundation/plan.md]`. Also replace the second bullet of the "How AI was used" section in PROMPTS.md with: "- **Claude Code** — spec-driven, with role-specific subagents: a test-writer (opus) writes tests from each step's acceptance criteria, an implementer (sonnet) writes code until they pass without touching them, and three read-only auditors (opus) review security, code quality and architecture. File boundaries are enforced by a hook. The agents never commit; the author reviews and commits tests and code separately."
8. Run `pnpm exec prettier --check CLAUDE.md PROMPTS.md ".claude/**/*.md"`; fix with `--write` if needed.

Then stop and report: files created/changed/deleted, hook verification results, agents listed, anything unexpected, and the exact git commands for me to commit this change (explicit paths — there is no .gitignore yet, so never `git add -A` or `git add .`).

[file contents omitted — see the committed files: CLAUDE.md, .claude/agents/*, .claude/hooks/guard-paths.sh, .claude/specs/01-foundation/plan.md]
```

### PROMPTS.md authorship revision

```text
Rewrite the authorship sections of PROMPTS.md yourself. Do not change any other file and do not commit.

Goal: the reader must see that the author set the requirements and made the decisions, and that AI was a tool he directed. The current "How AI was used" and "Planning (Claude chat)" sections wrongly read as if the author asked for advice and the AI decided. Rewrite everything from `## How AI was used` up to (not including) `## Claude Code`; keep every entry under `## Claude Code` unchanged.

Facts to use (do not invent others):
- Claude (chat) was used under the author's direction: first a file-by-file review of the downloaded scaffold for scams, worms and malware before any agent or install script ran locally; then refining the author's plan. When the author asked "what would a senior engineer do", it was a technique to get stronger proposals to choose from, not a request for decisions.
- Decisions made by the author: security review before running anything; zod validation of request parameters and config instead of trusting inputs or hardcoding values; zod schemas shared between frontend and backend; a unified error format with user-friendly notifications that never expose internals; feature-based architecture; optimistic updates with rollback; attribute- and role-based selectors for e2e instead of CSS classes; accessibility from the start; reusable components (one product card, shared buttons, the wishlist heart); a Claude Code setup with skills for the latest Material UI version and research on Material UI v9 and Emotion best practices; spec-driven development (spec with acceptance criteria → tests from the spec → code; failing tests mean fixing the code, never the tests); role-separated agents (a cheaper model implements, separate agents audit security, code quality and architecture); the agent performs every action through prompts and never commits, and each feature folder keeps plan, progress, decisions and debt; a deliberate scope cut, with the removed parts kept as interview discussion points.
- AI contributions the author accepted: a dual ESM/CommonJS build for the shared package; no rollback when the server reports the desired state already exists (409 on add, 404 on remove); API details (`{ items }` envelope, full products in the wishlist response, 400 for an unknown type); TanStack Query and React Router; enforcing the test/code boundary with a hook; the Material UI MCP server.
- Current Claude Code setup: test-writer (opus), implementer (sonnet), three read-only auditors (opus); file boundaries enforced by a hook; the author reviews and commits tests and code separately.

Required structure, in this order:
1. `## How AI was used` — two bullets: Claude (chat) and Claude Code.
2. `## Planning (Claude chat)` — a short numbered summary of what the author asked for and decided, written with the author as the actor ("Required…", "Decided…", "Defined…"), noting the conversation was in Russian.
3. `## Decisions made by the author` — one bullet per decision, bold name plus one sentence.
4. `## AI contributions accepted by the author` — one bullet each.
5. `## Why the workflow is this heavy for a small task` and `## Why the workflow changed after Step 00` — copy the two paragraphs between the markers below word for word, first person, unchanged.

Style: plain, factual English, short sentences, no marketing words, no praise of the author.

=== AUTHOR TEXT ===
## Why the workflow is this heavy for a small task

This is deliberate. The task asks to show how I work with AI, so I used my regular pipeline as is rather than a shortened version of it.

## Why the workflow changed after Step 00

While discussing the bootstrap result I realised that in a brand-new repo the agent has no existing conventions to infer. Everything has to be stated explicitly: what to build, how, and who may touch which files. That led to specs with acceptance criteria and role-separated agents.
=== END AUTHOR TEXT ===

Then:
- Log this prompt: append to PROMPTS.md a section `### PROMPTS.md authorship revision` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
- Run `pnpm exec prettier --check PROMPTS.md`; fix with `--write` if needed.
- Stop and show me the full rewritten sections so I can review them before committing, plus the exact git command to commit PROMPTS.md.
```

### PROMPTS.md cleanup

```text
Revise PROMPTS.md only. Do not touch any other file. Do not commit or stage anything.

1. In "## How AI was used", first bullet: delete the sentence starting "When the author asked" and ending "not a request for decisions."
2. Replace the numbered list in "## Planning (Claude chat)" with:
   1. Required a file-by-file security review of the scaffold before any agent or install script ran locally.
   2. Set the architecture and contract baseline and the frontend requirements (see Decisions below), asking Claude for stronger alternatives to choose from.
   3. Reviewed the full plan for weak points and cut the scope; the removed parts are kept as interview discussion points.
   4. After Step 00, switched to spec-driven development with role-separated agents (see "Where I corrected the AI").
3. In "## Decisions made by the author": delete the bullets "Security review first", "Reusable components" and "Material UI tooling"; merge "Accessible e2e selectors" and "Accessibility from the start" into one bullet: "**Accessibility** — part of done from the start; e2e tests use role- and attribute-based selectors instead of CSS classes."
4. Delete the section "## Why the workflow changed after Step 00" and add in its place:

## Where I corrected the AI

- After Step 00 I noticed the agent was working differently from how I usually work and was writing things into decisions.md that I had not decided. I stopped it and corrected the decisions. That showed spec-driven development had never been agreed upfront: in a brand-new repo the agent has no conventions to infer, so everything has to be stated explicitly. I then switched to the spec-driven workflow with role-separated agents.

5. Use first person ("I") instead of "the author" everywhere above "## Claude Code", including headings: "## Decisions I made", "## AI contributions I accepted".
6. Append this prompt verbatim under "### PROMPTS.md cleanup" at the end of the file, in a fenced text block.
7. Run `pnpm exec prettier --check PROMPTS.md`; fix with `--write` if needed.

Then stop and report:
- the full text from "## How AI was used" up to "## Claude Code";
- `git status`;
- the exact git commands, with explicit paths (no `git add -A` or `git add .`), to commit everything in this order: (1) the untouched scaffold without CLAUDE.md, PROMPTS.md, .mcp.json, .claude/ and apps/frontend/dist; (2) the workflow files: CLAUDE.md, PROMPTS.md, .mcp.json, .claude/. If something in git status doesn't fit these two commits, list it and ask me.
```

### PROMPTS.md wording fix

```text
Rewrite only the section "## Where I corrected the AI" in PROMPTS.md. Do not change any other section or file, and do not commit.

New meaning, first person, plain factual English, 3–4 short sentences:
- After Step 00 I noticed the agent was not following my usual pipeline: it executed one big plan and recorded every decision in one place, without separating my decisions from its proposals.
- I stopped and made the split explicit: the decisions I made and the AI proposals I accepted are listed separately above.
- A brand-new repo has no conventions for the agent to infer, so everything has to be stated: what to build, how, and who may touch which files.
- That is why I moved to spec-driven development with acceptance criteria and role-separated agents.

Do not say or imply that any recorded decision was made without my approval.

Then:
- Log this prompt: append to PROMPTS.md a section `### PROMPTS.md wording fix` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
- Run `pnpm exec prettier --check PROMPTS.md`; fix with `--write` if needed.
- Stop and show me the rewritten section.
```

### Step 01 — Tests

```text
Phase: tests for step 01-foundation.

1. Log this prompt: append to PROMPTS.md a section `### Step 01 — Tests` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Delegate to the test-writer subagent: write the tests for .claude/specs/01-foundation/plan.md — every acceptance criterion verified by test (AC-1 to AC-8) — following its instructions and the "Contract for tests" section of the plan. No production code.
3. When it finishes, relay its report: files created, AC → tests table, the expected failure reason of each new suite, contract decisions, open questions.

Do not commit. Finish with the exact git commands for me to commit this phase, using explicit paths (never `git add -A` or `git add .`; leave out .claude/settings.local.json, .idea/, .DS_Store, *.tsbuildinfo and build output). Then stop.
```

### Step 01 — Spec amendment and tests

```text
Phase: reopen tests for step 01-foundation (spec amendment).

1. Log this prompt: append to PROMPTS.md a section `### Step 01 — Spec amendment and tests` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Amend .claude/specs/01-foundation/plan.md:
   - In task 4, ProductQuerySchema: "an empty or whitespace-only `type` is treated as not provided (`undefined`); the 100-character limit on `search` applies after trimming."
   - Extend AC-3 with: "an empty `type` (`?type=`) is treated as no filter; a search of 100 characters surrounded by spaces is accepted; 101 characters after trimming is rejected."
   - In task 1, add: "Add a root `.prettierrc` with `"singleQuote": true` to match the scaffold's style, and make `format` / `format:check` cover `packages/**` as well as `apps/**`."
   - Record both contract choices in decisions.md with the reason: consistent with blank search becoming `undefined`, and padding is not part of the user's query.
3. Add to .claude/specs/01-foundation/debt.md: "apps/frontend/src/App.test.tsx uses `as unknown as typeof fetch`, which CLAUDE.md forbids. Fix it in step 03, where this test is rewritten."
4. Delegate to the test-writer subagent: add tests for the amended AC-3 cases to packages/shared/src/catalog.test.ts. Verify them against a throwaway implementation outside the repo, as before, and confirm they fail in the repo only because the module is missing.
5. Relay its report and update the AC → tests table in progress.md.

Do not commit. Finish with the exact git commands for me to commit, using explicit paths. Then stop.
```

### Step 01 — Implement

```text
Phase: implement step 01-foundation.

1. Log this prompt: append to PROMPTS.md a section `### Step 01 — Implement` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Amend task 1 in .claude/specs/01-foundation/plan.md: a tracked .gitignore already exists, so merge the required entries into it instead of creating a new one, and also ignore `.idea/` and `.claude/settings.local.json`. Record this under "Deviations" in progress.md.
3. Delegate to the implementer subagent: implement every task in .claude/specs/01-foundation/plan.md until all tests pass, without modifying any test file, and verify every acceptance criterion, including the command-based ones: AC-9 (clean state: delete every node_modules and dist, pnpm install --frozen-lockfile, then all checks, no test warnings), AC-10 (start pnpm dev, check both URLs, stop it) and AC-11 (start node apps/backend/dist/main, check the endpoint and that dist has no spec files, stop it). If, after adding the Prettier config, any test file fails format:check, do not touch it — list the files in the report.
4. When it finishes, relay its report: files created/changed, AC status table with how each was verified, decisions, deviations, check results, open questions.

Do not commit. Finish with the exact git commands for me to commit this phase: `git add -A` is fine only if `git status` shows no build output, node_modules, .idea/, .DS_Store, *.tsbuildinfo or .claude/settings.local.json; otherwise use explicit paths. Then stop.
```

### Step 01 — Audit

````text
Phase: audit step 01-foundation.

1. Log this prompt: append to PROMPTS.md a section `### Step 01 — Audit` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Run the security-auditor, quality-auditor and architecture-auditor subagents in parallel on step 01-foundation (.claude/specs/01-foundation/plan.md). They are read-only. The tests were committed before implementation, so the implementation is the uncommitted diff (git status and git diff HEAD, including untracked files).
3. When all three finish, write .claude/specs/01-foundation/audit.md with: the date; each auditor's report verbatim under its own heading; a merged findings table with duplicates combined, sorted by severity (`Severity | Axis | File:line | Issue | Suggested fix`); and the verdict `Ready to commit: yes / no` — "no" if any blocker or major finding exists.

Do not change any other file and do not commit. Then report the merged findings table and the verdict, and stop.
````

### Step 01 — Audit fixes: spec and tests

```text
Phase: audit fixes for step 01-foundation — spec amendment and tests.

1. Log this prompt: append to PROMPTS.md a section `### Step 01 — Audit fixes: spec and tests` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Amend .claude/specs/01-foundation/plan.md with a section `## Amendments from the audit`:
   - ProductSchema `image` accepts only `http` and `https` URLs. Extend AC-2: "rejects an image URL with a non-http(s) scheme such as `javascript:alert(1)` or `ftp://example.com/a.jpg`."
   - ProductIdParamSchema accepts only a canonical positive integer string. Extend AC-4: "also rejects `"0x10"`, `"1e3"`, `" 5 "`, `"+5"` and `"05"`."
   - CI job declares `permissions: contents: read`.
   - Shared `typecheck` checks both the ESM and the CJS tsconfig; `tsconfig.esm.json` extends `tsconfig.json` instead of repeating options; drop the non-standard `module` field from the shared package.json.
   - Lint covers `packages/shared/scripts/*.mjs` and config files; `format` / `format:check` cover the whole repo through `prettier . ` with a `.prettierignore` (build output, lockfile, coverage).
   Record the reasons in decisions.md: scheme restriction prevents unsafe URLs reaching `img src`; canonical ids make the API predictable.
3. Add to .claude/specs/01-foundation/debt.md:
   - "apps/frontend/src/App.tsx does not check `res.ok` and does not validate the response with StoreNameResponseSchema — fix in step 03."
   - "ProductQuerySchema input type is `unknown` per field because of `z.preprocess`; type the URL query explicitly in step 03."
   - "Running one app's tests alone on a clean clone needs shared built first — document in the README in step 04."
   Add to decisions.md: "pnpm deduplicated @types/node from 22.19.17 to 25.5.2 when the shared package was added; no code impact."
4. Delegate to the test-writer subagent: add tests for the extended AC-2 and AC-4 cases to the existing shared test files. Confirm they fail against the current implementation for the right reason.
5. Relay its report and update the AC → tests table in progress.md.

Do not commit. Finish with the exact git commands for me to commit, using explicit paths. Then stop.
```

### Step 01 — Audit fixes: spec and tests, round 2

```text
Phase: audit fixes for step 01-foundation — spec and tests, round 2.

1. Log this prompt: append to PROMPTS.md a section `### Step 01 — Audit fixes: spec and tests, round 2` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Extend the `## Amendments from the audit` section of .claude/specs/01-foundation/plan.md:
   - ProductIdParamSchema rejects values above `Number.MAX_SAFE_INTEGER`. Extend AC-4: "rejects `"9007199254740992"` and `"99999999999999999999"`; accepts `"9007199254740991"`; rejects `"5\n"`."
   - ProductSchema `image`: the scheme check is case-insensitive and protocol-relative URLs are rejected. Extend AC-2: "accepts `HTTPS://example.com/a.jpg`; rejects `//example.com/a.jpg`."
   - `.prettierignore` also excludes `PROMPTS.md` and `.claude/specs/**/audit.md`, because they are verbatim logs.
   Record in decisions.md: safe-integer limit prevents two different ids mapping to the same number; verbatim logs are not reformatted.
3. Delegate to the test-writer subagent: add tests for the new AC-2 and AC-4 cases to the existing shared test files. Confirm each new test fails against the current implementation for the right reason, or, if a case already passes (for example `"5\n"`), say so explicitly and keep it as a regression guard.
4. Relay its report and update the AC → tests table in progress.md.

Do not commit. Finish with the exact git commands for me to commit this round, using explicit paths. Then stop.
```

### Step 01 — Audit fixes: implementation

```text
Phase: audit fixes for step 01-foundation — implementation.

1. Log this prompt: append to PROMPTS.md a section `### Step 01 — Audit fixes: implementation` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Delegate to the implementer subagent: implement every item in the "Amendments from the audit" section of .claude/specs/01-foundation/plan.md until all tests pass, without modifying any test file. Then run format:check, lint, typecheck, test and build from the repo root and confirm no warnings.
3. Run the security-auditor and quality-auditor subagents in parallel on the uncommitted diff only. Append their reports to .claude/specs/01-foundation/audit.md under `## Re-audit after fixes`, with a merged findings table and the verdict `Ready to commit: yes / no`.

Do not commit. Report: files changed, check results, re-audit findings and verdict, and the exact git commands to commit. Then stop.
```

### Step 01 — Close

```text
Phase: close step 01-foundation.

1. Log this prompt: append to PROMPTS.md a section `### Step 01 — Close` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Delegate to the implementer subagent (config only, no test files):
   - R-1: lint also covers apps/backend/vitest.config.ts, apps/frontend/vite.config.ts and apps/frontend/vitest.config.ts.
   - R-2: in eslint.config.mjs, apply Node globals only to packages/shared/scripts/** and config files, not to packages/shared/src/** (that code also runs in the browser).
   Then run format:check, lint, typecheck, test and build from the repo root.
3. Record in .claude/specs/01-foundation/:
   - decisions.md: R-1 and R-2 fixed; R-3 (user-facing validation messages instead of raw zod messages in ApiError.details) moved to step 02, where the backend builds details from zod issues.
   - debt.md: R-4 "some oddly formed http(s) image URLs are accepted as typed — normalise with the URL constructor if image URLs ever come from users"; R-5 "a rejected image scheme only says Invalid URL — add a specific message together with R-3".
   - progress.md: step 01 closed.

Do not commit. Report check results and the exact git command to commit. Then stop.
```

### Step 02 — Spec and tests

```text
Phase: spec and tests for step 02-backend.

1. Log this prompt: append to PROMPTS.md a section `### Step 02 — Spec and tests` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside), except replace everything from `=== PLAN ===` to `=== END PLAN ===` with the line `[plan omitted — see .claude/specs/02-backend/plan.md]`.
2. Create .claude/specs/02-backend/plan.md with exactly the content between `=== PLAN ===` and `=== END PLAN ===`. Create progress.md, decisions.md and debt.md in the same folder with the same headings as in step 01.
3. Yourself (not a subagent), add the test-only dev dependencies to apps/backend: `supertest` and `@types/supertest` (latest stable). Record this in decisions.md.
4. Delegate to the test-writer subagent: write the tests for every acceptance criterion verified by test (AC-1 to AC-14), following the "Contract for tests" section. Each new test must fail because the behaviour or module is missing. Verify the tests against a throwaway implementation outside the repo, as in step 01.
5. Relay its report: files created, AC → tests table, the failure reason per suite, contract decisions, open questions.

Do not commit. Finish with the exact git commands for me to commit, using explicit paths. Then stop.

[plan omitted — see .claude/specs/02-backend/plan.md]
```

### Step 02 — Implement

```text
Phase: implement step 02-backend.

1. Log this prompt: append to PROMPTS.md a section `### Step 02 — Implement` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Record these decisions in .claude/specs/02-backend/decisions.md before delegating:
   - An unexpected field is reported with the key name as its path (for example `extra`), not an empty path.
   - A blank environment value (for example `PORT=`) is treated as unset, so the default applies.
   - The implementer chooses how to detect a malformed JSON body (preferably the body-parser error in the filter, otherwise middleware in configureApp) and records the choice and reason.
3. Delegate to the implementer subagent: implement every task in .claude/specs/02-backend/plan.md until all tests pass, without modifying any test file or test-utils. Add `@nestjs/config`. Then verify AC-15: run format:check, lint, typecheck, test and build from the repo root with no warnings; start pnpm dev and run a curl request against every endpoint, including the error cases (unknown type, invalid body, unknown product, duplicate add, delete missing, invalid id, unknown route); stop it.
4. Relay its report: files created/changed, AC status table with how each was verified, decisions, deviations, check results, the curl examples with real responses, open questions.

Do not commit. Then stop.
```

### Step 02 — Audit

````text
Phase: audit step 02-backend.

1. Log this prompt: append to PROMPTS.md a section `### Step 02 — Audit` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Run the security-auditor, quality-auditor and architecture-auditor subagents in parallel on step 02-backend (.claude/specs/02-backend/plan.md). They are read-only. The tests were committed before implementation, so the implementation is the uncommitted diff (git status and git diff HEAD, including untracked files).
3. When all three finish, write .claude/specs/02-backend/audit.md with: the date; each auditor's report verbatim under its own heading; a merged findings table with duplicates combined, sorted by severity (`Severity | Axis | File:line | Issue | Suggested fix`); and the verdict `Ready to commit: yes / no` — "no" if any blocker or major finding exists.

Do not change any other file and do not commit. Then report the merged findings table and the verdict, and stop.
````

### Step 02 — Audit fixes: spec and tests

```text
Phase: audit fixes for step 02-backend — spec amendment and tests.

1. Log this prompt: append to PROMPTS.md a section `### Step 02 — Audit fixes: spec and tests` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Add to .claude/specs/02-backend/plan.md a section `## Amendments from the audit` with these acceptance criteria:
   - AC-16: Request-body errors use the ApiError shape with code `VALIDATION_ERROR` and are logged at warn level without a stack: a body over the size limit → 413 `Request body is too large`; an unsupported charset or content encoding → 415 `Unsupported request body encoding`; a body that cannot be decoded (for example corrupt gzip) → 400 `Request body could not be read`.
   - AC-17: Any other 4xx HttpException returns its status with code `VALIDATION_ERROR` and the fixed message `Request could not be processed`; the exception's own message never reaches the client.
   - AC-18: A malformed JSON body, or a JSON body that is not an object (`null`, `"x"`, `3`), → 400 `VALIDATION_ERROR` with the message `Request body must be a JSON object`. This replaces the message in AC-7.
   - AC-19: Security headers via helmet: responses include `x-content-type-options: nosniff` and do not include `x-powered-by`.
   - AC-20: `apps/backend/dist` contains no `test-utils` code (verified by command).
   Also list the non-behavioural fixes for the implement phase: warn log in `WishlistService.list()` for an id without a product and document the invariant; correct the `abortOnError` comment in main.ts and avoid logging a bad config twice; move all inline validation messages into `ValidationMessage`; save the curl examples and real responses in progress.md; one constant for the port message; `HttpStatus.*` instead of numeric literals; trim search only in the schema; freeze stored products; return early in the filter when headers were already sent.
   Record in decisions.md: body errors reuse `VALIDATION_ERROR` so the shared error-code contract from step 01 stays unchanged; helmet added after the audit as a standard hardening step.
3. Add to debt.md: "404 `Route not found` is used for every NotFoundException; domain 404s go through AppException, so revisit only if a resource 404 is ever raised as NotFoundException." and "WishlistRepository is synchronous; make it async when it moves to a database." Correct the earlier debt.md entry about body-parser errors to match AC-16. Record "blankToUndefined is duplicated in shared and backend config — acceptable, they validate different inputs."
4. Delegate to the test-writer subagent: add tests for AC-16 to AC-19 and update the existing AC-7 test to the new message from AC-18 (this phase is explicitly reopened for that change). Confirm every new or changed test fails against the current implementation for the right reason.
5. Relay its report.

Do not commit. Finish with the exact git commands to commit, using explicit paths. Then stop.
```

### Step 02 — Audit fixes: implementation

```text
Phase: audit fixes for step 02-backend — implementation.

1. Log this prompt: append to PROMPTS.md a section `### Step 02 — Audit fixes: implementation` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. In .claude/specs/02-backend/decisions.md, append under the older malformed-JSON entry (do not rewrite it): "Superseded by AC-18: the message is now `Request body must be a JSON object`."
3. Delegate to the implementer subagent: implement everything in the "Amendments from the audit" section of .claude/specs/02-backend/plan.md, including the non-behavioural fixes, until all tests pass, without modifying any test file or test-utils. Add `helmet` and apply it in configureApp before the body-error handling, so error responses also carry the security headers. Then run format:check, lint, typecheck, test and build from the repo root with no warnings, verify AC-20, and rerun the curl checks for the changed error cases.
4. Run the security-auditor and quality-auditor subagents in parallel on the uncommitted diff. Append their reports to .claude/specs/02-backend/audit.md under `## Re-audit after fixes`, with a merged findings table and the verdict `Ready to commit: yes / no`.

Do not commit. Report: files changed, check results, re-audit findings and verdict, and the exact git commands to commit. Then stop.
```

### Step 02 — Re-audit: tests

```text
Phase: reopen tests for step 02-backend (re-audit findings).

1. Log this prompt: append to PROMPTS.md a section `### Step 02 — Re-audit: tests` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Add to the "Amendments from the audit" section of .claude/specs/02-backend/plan.md:
   - AC-21: The API accepts JSON bodies only. Nest's default body parsers are disabled; only the JSON parser configured in configureApp runs. An oversized or bad-charset `application/x-www-form-urlencoded` body never produces a 500: it gets a 4xx response in the ApiError shape.
   Record the reason in decisions.md: the API contract is JSON-only, and every enabled parser must go through the body-error handling.
3. Delegate to the test-writer subagent:
   - Fix the gzip test in apps/backend/src/common/request-body.e2e.spec.ts so the raw gzip bytes are actually sent (for example `.serialize((body) => body)`), as diagnosed in the re-audit.
   - Set `bodyParser: false` in src/test-utils/create-test-app.ts so tests build the app the same way as main.ts.
   - Add AC-21 tests: an oversized form body and a form body with an unsupported charset both get a 4xx in the ApiError shape, never a 500.
   Confirm the gzip test now passes against the current code, and each AC-21 test fails for the right reason.
4. Relay its report.

Do not commit. Finish with the exact git commands to commit, using explicit paths. Then stop.
```

### Step 02 — Re-audit: implementation

```text
Phase: re-audit fixes for step 02-backend — implementation.

1. Log this prompt: append to PROMPTS.md a section `### Step 02 — Re-audit: implementation` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Delegate to the implementer subagent, without modifying any test file or test-utils:
   - AC-21: `bodyParser: false` in main.ts.
   - Filter: when headers were already sent, log the error first, then return.
   - main.ts: a bad config is logged exactly once, without a duplicate stack; make the comment true; correct the claim in progress.md.
   - env.schema.ts: one constant for the repeated port message.
   - nest-cli.json: `deleteOutDir: true` so stale files never stay in dist.
   - request-body-error.ts: handle only body-parser errors (by their `type`), not every 4xx; include method and path in the warn log.
   Then run format:check, lint, typecheck, test and build from the repo root with no warnings, and verify AC-20 after a plain `pnpm build`.
3. Verify AC-21 against the real entry point: start `node apps/backend/dist/main`, send an oversized (about 200 kB) `application/x-www-form-urlencoded` body and one with `charset=foo` to `POST /api/wishlist` with curl, confirm both get a 4xx in the ApiError shape and no stack in the log, then stop the server. Record the commands and responses in progress.md.
4. Add to .claude/specs/02-backend/debt.md: "main.ts and test-utils/create-test-app.ts set the Nest app options separately; share one exported options constant so they cannot drift. Today AC-21 on main.ts is verified by curl, not by a test."
5. Run the quality-auditor subagent on the uncommitted diff only. Append its report to .claude/specs/02-backend/audit.md under `## Final check`, with the verdict `Ready to commit: yes / no`.
6. Mark step 02 closed in progress.md if the verdict is yes.

Do not commit. Report: files changed, check results, the curl results, the final-check findings and verdict, and the exact git commands to commit. Then stop.
```

### Step 03 — Spec and tests

```text
Phase: spec and tests for step 03-frontend.

1. Log this prompt: append to PROMPTS.md a section `### Step 03 — Spec and tests` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside), except replace everything from `=== PLAN ===` to `=== END PLAN ===` with the line `[plan omitted — see .claude/specs/03-frontend/plan.md]`.
2. Bookkeeping for step 02: append to .claude/specs/02-backend/debt.md the open final-check findings, each with a one-line follow-up: the double log of listen errors and the matching comment; the outdated "gzip-bomb test cannot pass" entry; compression-code check without `status === 400` and untested deflate/brotli paths; mark the old "any 4xx is a body error" decision as superseded; allowlisted error types that cannot occur today; an expected 4xx after headers were sent is not logged.
3. Create .claude/specs/03-frontend/plan.md with exactly the content between `=== PLAN ===` and `=== END PLAN ===`, and progress.md, decisions.md, debt.md with the usual headings.
4. Yourself (not a subagent), add the dependencies the tests and test-utils need, latest stable majors, and record them in decisions.md: in apps/frontend `@tanstack/react-query`, `react-router`, `@mui/icons-material` (same major as `@mui/material`), and dev `@testing-library/user-event`. If an installed major is newer than TanStack Query v5 or React Router v7, read its migration notes first and record differences.
5. Delegate to the test-writer subagent: write tests for every acceptance criterion verified by test (AC-1 to AC-15), following the "Contract for tests" section and the testing skill. Delete the scaffold test apps/frontend/src/App.test.tsx (its replacement lives in src/app/). Each new test must fail because the behaviour or module is missing. Verify the tests against a throwaway implementation outside the repo.
6. Relay its report: files created/deleted, AC → tests table, the failure reason per suite, contract decisions, open questions.

Do not commit. Finish with the exact git commands to commit, using explicit paths. Then stop.

[plan omitted — see .claude/specs/03-frontend/plan.md]
```

### Step 03 — Implement

```text
Phase: implement step 03-frontend.

1. Log this prompt: append to PROMPTS.md a section `### Step 03 — Implement` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Yourself, before delegating:
   - Run `pnpm exec prettier --write .claude/specs/03-frontend/plan.md` (table padding only).
   - Add to plan.md a section `## Amendments` with: "Root `engines.node` becomes `>=22.22.0` because React Router 8 requires Node 22.22+; `.nvmrc` stays `22`." Record it in decisions.md and move the matching debt.md item to resolved.
3. Delegate to the implementer subagent: implement every task in .claude/specs/03-frontend/plan.md, including the amendment, until all tests pass, without modifying any test file, test-utils or test-ids. Follow the `mui-v9` skill and check uncertain MUI v9 APIs through the mui-mcp server. Routes render every page and the not-found page inside AppLayout, and a page's render error is caught inside the route tree. Then run format:check, lint, typecheck, test and build from the repo root with no warnings, and start pnpm dev to confirm the frontend loads products from the real backend (fetch the page and the API through the Vite dev server), then stop it.
4. Relay its report: files created/changed, AC status table with how each was verified, decisions, deviations, check results, open questions. For AC-16, list how each review-only item is met: QueryClient defaults, notification queueing and dismissal, image fallback, Reload behaviour, MUI v9 rules, landmarks and heading order.

Do not commit. Then stop.
```

### Step 03 — Audit

```text
Phase: audit step 03-frontend.

1. Log this prompt: append to PROMPTS.md a section `### Step 03 — Audit` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Run the security-auditor, quality-auditor and architecture-auditor subagents in parallel on step 03-frontend (.claude/specs/03-frontend/plan.md). They are read-only. The tests were committed before implementation, so the implementation is the uncommitted diff (git status and git diff HEAD, including untracked files). The quality auditor pays particular attention to the mui-v9 skill rules, accessibility and the optimistic-update logic.
3. When all three finish, write .claude/specs/03-frontend/audit.md with: the date; each auditor's report verbatim under its own heading; a merged findings table with duplicates combined, sorted by severity (`Severity | Axis | File:line | Issue | Suggested fix`); and the verdict `Ready to commit: yes / no` — "no" if any blocker or major finding exists.

Do not change any other file and do not commit. Then report the merged findings table and the verdict, and stop.
```

### Step 03 — Audit fixes: spec and tests

```text
Phase: audit fixes for step 03-frontend — spec amendment and tests.

1. Log this prompt: append to PROMPTS.md a section `### Step 03 — Audit fixes: spec and tests` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Add to .claude/specs/03-frontend/plan.md, section `## Amendments from the audit`, these acceptance criteria:
   - AC-18: Typing `clean code` with a pause longer than the debounce after `clean ` keeps exactly what the user typed in the field, spaces included; the URL and the request get the trimmed value.
   - AC-19: The search field has `maxLength` equal to a shared `SEARCH_MAX_LENGTH` (100) exported from `@catalog/shared` and used by `ProductQuerySchema`; a URL search longer than 100 characters is clamped to its first 100 characters before the request.
   - AC-20: An error thrown while rendering the layout shows the app fallback (`Something went wrong`, `Reload`) through the root route's `errorElement`.
   - AC-21: Wishlist mutations run one at a time (`scope: { id: 'wishlist' }`): the second request starts only after the first settles, and rolling back a failed toggle does not undo a different, successful toggle.
   - AC-22: `request` and `requestNoContent` forward an `AbortSignal` to `fetch`; queries pass React Query's signal.
   - AC-23: When the wishlist request fails, the nav link shows no count (accessible name `Wishlist`) and one error notification with the user message.
   - AC-24: The error fallback title is an `h1`; the loading region contains visually hidden text `Loading products`.
   - AC-25: After removing an item on the wishlist page, focus moves to the `Wishlist` heading.
   - AC-26: `parseEnv` treats an empty `VITE_API_URL` as unset, strips a trailing slash, and throws naming the variable when it is missing in production mode.
   - AC-27: Two notifications are shown one after another (the second appears after the first is dismissed); a product image that fails to load is replaced by a placeholder with role `img` and the product name as its label.
   Also list the non-behavioural fixes for the implement phase: ErrorBoundary logs errors in `componentDidCatch` via one `reportError` function (the only allowed `console.error`); `features/wishlist/index.ts` as the public entry point used by catalog and layout; catalog uses the shared `ProductQuery` type instead of hand-written copies; upgrade `zod` to `^4.6.6` or later in every package (security advisory); `referrerPolicy="no-referrer"` on product images; keep the original error as `cause` in `NETWORK_ERROR`; theme spacing instead of `280px`; export grid constants through `ProductGrid/index.ts`; record the `shared/hooks/` folder in decisions.md.
   Record decisions: the red heart follows the common "favourite" convention; the direct backend URL with CORS is kept instead of a Vite proxy so CORS is exercised in development too.
3. Add to .claude/specs/03-frontend/debt.md: Content-Security-Policy for the frontend (needs a policy compatible with MUI inline styles); dev-only advisories in vite, vitest and happy-dom; subagents do not get project MCP servers — add `mcpServers` to the implementer frontmatter; the UI is checked in a browser by the author before the demo. In step 01 debt.md, mark as resolved the items this step closed (App.tsx `res.ok` and validation, `z.input` typing, the `as unknown as` cast).
4. Delegate to the test-writer subagent: add tests for AC-18 to AC-27, updating existing tests where an amendment changes them (this phase is explicitly reopened). Confirm each new or changed test fails against the current implementation for the right reason.
5. Relay its report.

Do not commit. Finish with the exact git commands to commit, using explicit paths. Then stop.
```

### Step 03 — Audit fixes: implementation

```text
Phase: audit fixes for step 03-frontend — implementation.

1. Log this prompt: append to PROMPTS.md a section `### Step 03 — Audit fixes: implementation` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Record in .claude/specs/03-frontend/decisions.md:
   - On `/wishlist`, a failed wishlist load shows only the inline error, no extra notification (AC-23 notification applies elsewhere).
   - When a removal on the wishlist page fails and is rolled back, focus stays on the `Wishlist` heading; the item reappears and the error notification explains why.
   - Rollback restores only the product whose mutation failed, because with `scope` the optimistic updates still apply immediately (AC-21).
3. Delegate to the implementer subagent: implement everything in the "Amendments from the audit" section of .claude/specs/03-frontend/plan.md, including the non-behavioural fixes and the zod upgrade, following the decisions above, until all tests pass, without modifying any test file, test-utils or test-ids. Rebuild shared after adding `SEARCH_MAX_LENGTH`. Then run format:check, lint, typecheck, test and build from the repo root with no warnings.
4. Run the quality-auditor and security-auditor subagents in parallel on the uncommitted diff only. Append their reports to .claude/specs/03-frontend/audit.md under `## Final check`, with a merged findings table and the verdict `Ready to commit: yes / no`.
5. If the verdict is yes, mark step 03 closed in progress.md.

Do not commit. Report: files changed, check results, the final-check findings and verdict, and the exact git commands to commit. Then stop.
```

### Step 04 — README

```text
Phase: step 04 — README and closing documentation.

1. Log this prompt: append to PROMPTS.md a section `### Step 04 — README` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Bookkeeping: append to .claude/specs/03-frontend/debt.md the open final-check findings, each with a one-line follow-up: visually hidden text sx values; rollback order for a product no longer in the cache; production advisories in express/multer dependencies (proxy-addr, multer, body-parser, qs) — run `pnpm audit --prod` and upgrade Nest/Express when patched versions are available; a wishlist load failure on /wishlist notifies later on another page; duplicate accessible name on the loading region; `reportError` shadows `window.reportError`; a request cancelled while reading the body is reported as INVALID_RESPONSE; only one trailing slash is stripped from VITE_API_URL; the old zod 4.3.6 stays in the lockfile through a dev-only lint plugin.
3. Create .claude/specs/04-readme/ with plan.md (this prompt's requirements), progress.md, decisions.md, debt.md.
4. Rewrite README.md for a reviewer. Plain, factual English, first person where it is about my choices. Sections, in order:
   - Overview: what the app does; core features and the four extensions implemented (wishlist page, remove, search, duplicate prevention).
   - Quick start: prerequisites (Node >=22.22.0 — React Router 8 needs it; pnpm via `corepack enable`), install, `pnpm dev`, URLs, and every root script. Note that `pnpm test` / `pnpm typecheck` build the shared package first, so run app scripts from the root on a clean clone.
   - Configuration: env variables of both apps with defaults, from the `.env.example` files.
   - API: the endpoint table with status codes, and the error shape with one example.
   - Architecture: the folder tree with one line per area and why — shared zod contracts used by both apps (dual ESM/CJS build because Nest is CommonJS and Vite is ESM), backend feature modules with a repository interface, frontend app/features/shared.
   - Key decisions and trade-offs: server-side filtering; `{ items }` envelope; 409 on duplicate vs an idempotent PUT; optimistic updates with per-item rollback and the no-rollback rule for "already in the desired state"; serialised wishlist mutations; unified error format with fixed user-facing messages; request-body error handling and helmet; direct backend URL with CORS instead of a Vite proxy; why there is no virtualization or pagination for 10 items. Link to .claude/specs/*/decisions.md for details.
   - Assumptions: single global in-memory wishlist; USD prices; the `image` field exists in the data although the brief does not list it; an unknown product type is a 400; new product types need a schema change.
   - Testing: the spec → tests → code workflow; what is covered (shared schemas, backend unit and HTTP tests, frontend HTTP layer, hooks, pages); test counts from the current run; tests were checked against deliberately broken implementations during the tests phases.
   - What I would improve with more time: rate limiting (@nestjs/throttler); HTTP caching for the catalog (ETag/Cache-Control), and a server cache only once a database exists; persistence behind WishlistRepository and a per-user wishlist with auth; pagination and virtualization for a large catalog; Playwright with axe in CI; Content-Security-Policy; OpenAPI generated from the zod schemas; prices in minor units; pinning CI actions by SHA; shared Nest app options for main.ts and tests; mutation testing on the frontend. Link to the debt.md files.
   - How I worked with AI: two or three sentences and a link to PROMPTS.md (which holds the decisions I made, the AI contributions I accepted, and every prompt) and to .claude/ (agents, skills, specs). Do not repeat PROMPTS.md content.
   - Time spent: derive from git commit timestamps (first to last commit, plus a note that planning happened before the first commit); state it as approximate and explain in one sentence why it exceeds the suggested hour: I used my regular spec-driven, audited pipeline because the task asks how I work with AI.
   Keep a short "Original brief" section at the end summarising the challenge in two or three lines.
5. Verify the README as a reviewer would: clone the repository into a temporary directory (`git clone` of the local repo at HEAD plus the uncommitted README via a temporary copy is fine), follow the Quick start literally — install, test, build, start `pnpm dev`, request the frontend and `GET /api/products`, stop it — and fix any instruction that does not work. Remove the temporary directory.
6. Run format:check from the repo root.

Do not commit. Report: README section list, the verification result step by step, the computed time spent, and the exact git commands to commit. Then stop.
```

### Step 05 — Mutation testing

```text
Phase: step 05 — mutation testing with Stryker (shared and backend).

1. Log this prompt: append to PROMPTS.md a section `### Step 05 — Mutation testing` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. README wording fix: replace the claim that server-side filtering "scales" with: "Filtering on the server keeps the client simple and is where database filtering and pagination would go later." Record it in .claude/specs/04-readme/decisions.md.
3. Create .claude/specs/05-mutation/ with plan.md (this prompt's requirements), progress.md, decisions.md, debt.md.
4. Yourself, add `@stryker-mutator/core` and `@stryker-mutator/vitest-runner` as dev dependencies where needed. Check the vitest-runner's supported vitest range against our vitest 4 first; if it does not support it, stop and report instead of downgrading anything.
5. Configure Stryker for packages/shared and apps/backend:
   - mutate only production source (`src/**/*.ts`), excluding tests, test-utils, `main.ts` and type-only files;
   - use each package's existing vitest config; incremental mode with the incremental file in a gitignored location; HTML and clear-text reporters, reports under a gitignored `reports/` folder;
   - a `mutation` script in each of the two packages and a root `mutation` script that runs both (shared first, after building it);
   - not part of CI or `pnpm test` — record why in decisions.md (runtime).
   If the backend cannot run under Stryker because of the SWC decorator transform, run shared only and record the blocker in debt.md.
6. Run it. Then:
   - set `thresholds.break` in each config to the achieved score rounded down to the nearest 5, so the score cannot silently drop;
   - list every surviving and no-coverage mutant in progress.md, classified as (a) equivalent — cannot be killed, with a one-line reason, or (b) a real test gap, with the behaviour that is untested. Do not write or change tests in this phase.
7. Add a "Mutation testing" section to README.md under Testing: how to run it, the score per package, what the survivors were, and that frontend mutation testing is listed under improvements.
8. Run format:check, lint, typecheck, test and build from the repo root.

Do not commit. Report: scores per package, the survivor classification table, the run time, check results, and the exact git commands to commit. Then stop.
```

### Step 05 — Close mutation gaps

```text
Phase: step 05 — close the mutation-testing gaps (tests only).

1. Log this prompt: append to PROMPTS.md a section `### Step 05 — Close mutation gaps` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. Record in .claude/specs/05-mutation/decisions.md: "This phase adds tests for behaviour that already exists and is correct. Unlike a normal tests phase, the new tests must pass against the current code; their purpose is to kill the class (b) mutants listed in progress.md. No production code changes."
3. Delegate to the test-writer subagent: for every class (b) mutant in .claude/specs/05-mutation/progress.md, add or tighten tests in the existing test files so the mutant is killed — image URL schemes like `git+https:` and `https2:`; the `Must be a JSON object` message; an HttpException with a 5xx status including exactly 500; throwing a non-Error value; non-body-parser, null and string errors passed on to `next()`; server-side body-parser errors staying 500; the warn log for a rejected body; detail path and one detail per unknown key; the `; ` separator between env problems; the duplicate-id error message; the wishlist branch for an id whose product no longer exists (skipped and warned). Every new test must pass against the current code. No production code, no `.skip`/`.only`.
4. Run `pnpm mutation` from the root (incremental). Update progress.md with the new scores and remaining survivors, raise `thresholds.break` in each Stryker config to the new score rounded down to the nearest 5, and update the scores and survivor summary in README's "Mutation testing" section.
5. Run format:check, lint, typecheck, test and build from the repo root.

Do not commit. Report: tests added per mutant group, old and new scores, remaining survivors, new thresholds, check results, and the exact git commands to commit. Then stop.
```

### Step 05 — Threshold adjustment

```text
Phase: step 05 — threshold adjustment.

1. Log this prompt: append to PROMPTS.md a section `### Step 05 — Threshold adjustment` containing this prompt verbatim in a fenced text block (use a fence longer than any backtick run inside).
2. In packages/shared/stryker.config.json set `thresholds.break` to 95. Record in .claude/specs/05-mutation/decisions.md: "A break threshold of 100 leaves no room for a future equivalent mutant; 95 keeps the guard while avoiding false failures." Update the threshold mentioned in README's "Mutation testing" section and mark step 05 closed in progress.md.
3. Run `pnpm mutation` and format:check from the repo root.

Do not commit. Report the results and the exact git command to commit. Then stop.
```
