# Audit — step 01-foundation

Date: 2026-11-30

Scope: the uncommitted diff against HEAD (96505a9, tests committed before implementation), including untracked files. Auditors: `security-auditor`, `quality-auditor`, `architecture-auditor`, run in parallel, read-only.

Note on AC-11: the architecture auditor found port 3000 held by another node process during its run. The quality auditor was running `node apps/backend/dist/main` for AC-11 in parallel, so that was most likely its server. Port 3000 was free after both auditors finished. The quality auditor's AC-11 check passed: the endpoint responds and `dist` has no spec or test files.

## Merged findings

Duplicates are combined. The severity shown is the highest any auditor gave.

| Severity | Axis | File:line | Issue | Suggested fix |
| --- | --- | --- | --- | --- |
| minor | Security, Quality | .github/workflows/ci.yml:1-9 | No `permissions:` block, so the job gets the repository's default `GITHUB_TOKEN` scope, which may be read/write. The job only needs read. | Add `permissions: { contents: read }` at workflow or job level. |
| minor | Quality, Security | apps/frontend/src/App.tsx:17 | `res.json()` is annotated as `StoreNameResponse` but never validated, and `res.ok` is never checked. The shared type suggests a safety that isn't there. This is in scope for the type swap, but it is not recorded in `debt.md`. | Add to `debt.md`: step 03 parses with `StoreNameResponseSchema`, handles `!res.ok` and replaces the `console.error` catch. |
| minor | Security | packages/shared/src/product.ts:11 | `image: z.url()` accepts any scheme (`javascript:alert(1)` passes). The risk is low for `<img src>`, but a later link or CSS use of `image` would become a sink. | `z.url({ protocol: /^https?$/ })` or `z.httpUrl()`. Re-check AC-7 against `products.json`. |
| minor | Security | packages/shared/src/wishlist.ts:9 | `z.coerce.number()` accepts `"0x10"`, `"1e3"` and `" 5 "`, so one id has several spellings. Lax canonicalisation, not exploitable. | Check `^[1-9]\d*$` before coercing, e.g. `z.string().regex(/^[1-9]\d*$/).pipe(z.coerce.number().int().positive())`. |
| minor | Architecture, Quality | packages/shared/package.json:27 (tsconfig.json:4-6) | `typecheck` runs only the bundler-resolution config. The nodenext CJS config is checked only by `build`. | Type-check both configs in `typecheck`, or record in `decisions.md` that `build` is the nodenext gate. |
| minor | Architecture | pnpm-lock.yaml | The lockfile diff is wider than the new importer: `@types/node` was deduped from 22.19.17 to 25.5.2 and `undici-types@6.21.0` was dropped. `progress.md` and `decisions.md` don't mention it. | Record the dedupe in `progress.md` / `decisions.md`, or align shared's `@types/node` range to keep the diff smaller. |
| minor | Quality | packages/shared/src/catalog.ts:7-14 | Because of `z.preprocess`, `z.input<typeof ProductQuerySchema>` is `unknown` per field. This is recorded in `decisions.md` but not in `debt.md`. | Add to `debt.md` for the catalog step, or type the frontend query builder from `ProductQuery`. |
| nit | Security, Quality | .github/workflows/ci.yml:11-13 | Actions are pinned by major tag, not by SHA. Already in `debt.md`. | Pin to SHAs with version comments when hardening. |
| nit | Quality | packages/shared/tsconfig.esm.json:5, package.json:11-14 | The ESM output has extensionless relative imports, so the `import` condition fails under plain Node ESM (`ERR_MODULE_NOT_FOUND`). Works for Vite and vitest, and the backend uses CJS. Already in `debt.md`. | Add `.js` extensions in the source, or use `rewriteRelativeImportExtensions` / nodenext for the ESM build. |
| nit | Architecture, Quality | package.json:11-12 | `format` / `format:check` cover only `{apps,packages}/**`; root files are not checked. This meets the spec. | `prettier --check .` with a `.prettierignore`. |
| nit | Architecture | packages/shared/package.json:29 | Lint covers only `src/**/*.ts`; `scripts/*.mjs` and `vitest.config.ts` are not linted. | Widen the lint glob, or accept and note it. |
| nit | Architecture | packages/shared/package.json:6-8 | Top-level `main` / `module` / `types` duplicate the `exports` map, and `module` is non-standard. | Keep `exports` (plus `main`/`types` as fallbacks) and drop `module`. |
| nit | Quality | packages/shared/tsconfig.json, tsconfig.esm.json | Both repeat `target` / `module` / `moduleResolution`. | Have `tsconfig.esm.json` extend `./tsconfig.json`. |
| nit | Quality | package.json:13-15 | Shared is built only by the root `pre*` hooks, so `pnpm --filter backend test` fails from a clean clone. Documented in `decisions.md`. | Mention it in the README, or add a vitest alias. |

**Ready to commit: yes** — there are no blocker or major findings.

---

## Security auditor report

### Findings

No blocker or major findings. I reviewed the uncommitted diff and every untracked file, excluding PROMPTS.md. I also ran a few schema edge cases against the built `packages/shared/dist/cjs`.

| Severity | File:line | Issue | Suggested fix |
| --- | --- | --- | --- |
| minor | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/packages/shared/src/product.ts:11 | `image: z.url()` accepts any URL scheme; I confirmed `"javascript:alert(1)"` passes `ProductSchema`. The data is server-owned and `<img src>` does not run `javascript:`, so the risk is low. But this schema is the boundary check for the product data file, and a later `<a href={image}>` or CSS use would become a sink. | Restrict the scheme: `z.url({ protocol: /^https?$/ })`, or `z.httpUrl()` in zod v4. AC-7 should still pass; check against `products.json`. |
| minor | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/packages/shared/src/wishlist.ts:9 | `z.coerce.number()` goes through `Number()`, so `"0x10"` becomes 16, `"1e3"` becomes 1000 and `" 5 "` becomes 5. Each is a valid id, so it is not exploitable, but `DELETE /wishlist/:productId` accepts several spellings of the same id. That is lax input canonicalisation. | Check the digits first, e.g. `z.string().regex(/^[1-9]\d*$/).pipe(z.coerce.number().int().positive())`, or a `z.preprocess` that only coerces `^\d+$`. AC-4 cases stay the same. |
| minor | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/.github/workflows/ci.yml:1-9 | There is no `permissions:` block, so the job gets the repository's default `GITHUB_TOKEN` scope, which can be read/write. The job only needs read. | Add `permissions: { contents: read }` at workflow or job level. |
| nit | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/.github/workflows/ci.yml:11-13 | Third-party actions are pinned by major tag (`@v4`), not by commit SHA. Already recorded in `debt.md`. | Pin to SHAs (with a version comment) when hardening, as `debt.md` says. |
| nit | /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/frontend/src/App.tsx:17 | The response body is typed `StoreNameResponse` without being parsed, which trusts an external input unchecked. The step only asked for the type swap. Same for the existing `console.error`. | Out of scope for this step. In step 03's API client, parse responses with `StoreNameResponseSchema` (and the other response schemas). |

### Pre-existing, not part of this diff

These are for later steps and are not counted as findings for 01.

- `/Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/src/main.ts`:
  - CORS origin is hard-coded to `http://localhost:5173` with `credentials: true`. That is a single fixed origin, not a wildcard, so it is acceptable, but `credentials: true` is not needed: there are no cookies or auth.
  - Port 3000 is hard-coded.
  - It uses `console.log`.
  - Whichever step adds the config module and error filter should move origin and port into validated config and probably drop `credentials`.
- There is no `ApiError` filter, body-size limit or malformed-JSON handling yet. That is expected, since 01 has no endpoints; checklist items 2 and 7 apply from the feature steps on.

### Verified as fine

- **Input validation (1):** the shared schemas are strict where the spec says so.
  - `AddToWishlistSchema` is a `z.strictObject`.
  - `ProductQuerySchema` rejects array values for `search` and `type` (repeated query params); I tested both.
  - `search` has its 100-character limit applied after trimming.
  - `.int()` rejects ids above the safe-integer range, e.g. `9007199254740993`.
  - The `products.json` data file is validated by the AC-7 test through `ProductListSchema`.
- **Error disclosure (2) and CORS (3):** no changes in this diff.
- **Secrets (4):**
  - No `.env` files are tracked or present.
  - `.gitignore` now ignores `.env` and `.env.*`, re-allows `.env.example`, and ignores `.claude/settings.local.json` and `dist`; `git check-ignore` confirms all of these.
  - There is no `process.env` or `import.meta.env` usage in `apps/*/src` or `packages/shared/src`.
  - The workflow has no secrets.
- **Dependencies (5):**
  - No new third-party packages. The lockfile only adds `link:` entries for the `@catalog/shared` workspace and `zod@4.3.6`, which was already resolved.
  - `@types/node` 22.19.17 and `undici-types` 6.21.0 are removed in favour of the existing 25.5.2 / 7.18.2.
  - Integrity hashes come from the registry, and no package has a non-registry `tarball` resolution.
  - No `preinstall` or `postinstall` scripts in any workspace `package.json`.
  - `packages/shared/scripts/write-esm-marker.mjs` only writes a local `dist/esm/package.json` and has no network access.
- **Frontend (6):** no `dangerouslySetInnerHTML`, `eval` or `new Function`.
- **Scripts and CI (8):**
  - The workflow triggers on `push` and `pull_request`, not `pull_request_target`.
  - It installs with `--frozen-lockfile` and does not download and run remote code (no `curl | sh`).
  - Node comes from `.nvmrc` and pnpm from `packageManager`.
  - The root `predev`, `pretypecheck` and `pretest` scripts only run the local shared build.
- **Build hygiene:** `apps/backend/tsconfig.build.json` keeps spec and test files out of the production build, so test fixtures do not ship.

### Summary

No blocker or major findings, so this step meets the "no blocker/major" bar. Three minor hardening items are worth fixing while the files are fresh: limiting `image` to http(s), making the id-param coercion strict, and adding read-only `permissions` to CI. The rest are already recorded as debt (action SHA pinning) or are pre-existing backend bootstrap code that belongs to the config and error-handling steps.

---

## Quality auditor report

### Checks (run from the repo root)

- `pnpm format:check`: passed; all matched files use Prettier style.
- `pnpm lint`: passed for 3 of 4 workspace projects (shared, backend, frontend), with no warnings.
- `pnpm typecheck`: passed. `pretypecheck` builds shared first; shared, backend and frontend (including `tsconfig.node.json`) are clean.
- `pnpm test`: passed. Shared 5 files / 74 tests, backend 4 / 7, frontend 1 / 2. Searching the output for warn, deprecat or error found nothing, so the esbuild/oxc warning is gone.
- `pnpm build`: passed. Shared (ESM + CJS), backend (`nest build`) and frontend (`tsc -b && vite build`, 281.9 kB JS), with no warnings.
- AC-11 (extra check): `node apps/backend/dist/main` returned `{"name":"The Tech Library"}`. `find apps/backend/dist -name '*spec*' -o -name '*test*'` found nothing.
- Not re-run: the clean-clone `pnpm install --frozen-lockfile` (it would change `node_modules`) and `pnpm dev` (AC-10). `progress.md` reports both as passed.

### Test integrity

- `git diff HEAD --stat` on `*.spec.ts`, `*.test.ts`, `*.test.tsx`, test-utils, `test/setup.ts` and `test-ids.ts` shows no changes. None of the test files from 96505a9 were modified.
- No `.skip`, `.only` or `.todo` in `apps/` or `packages/`.
- Test configs:
  - `apps/backend/vitest.config.ts` only gains `oxc: false`; its `include: ['src/**/*.spec.ts']` is unchanged.
  - The new `packages/shared/vitest.config.ts` includes `src/**/*.test.ts`, which is every shared suite. Nothing is excluded.

### Findings

No blocker or major findings.

| Severity | File:line | Issue | Suggested fix |
|---|---|---|---|
| minor | apps/frontend/src/App.tsx:17 | `.then((data: StoreNameResponse) => …)` only annotates an unvalidated `res.json()`, and `res.ok` is never checked. The shared type now suggests a safety that isn't there. `StoreNameResponseSchema` exists but isn't used. The spec limits this step to the type swap, so it is acceptable for now, but it is not recorded anywhere. | Add a `debt.md` entry: step 03 parses with `StoreNameResponseSchema` and handles `!res.ok`; the existing `console.error` catch belongs in the same rewrite. |
| minor | packages/shared/src/catalog.ts:7-14 | Because of `z.preprocess`, `z.input<typeof ProductQuerySchema>` is `{ type?: unknown; search?: unknown }`, so a frontend query builder typed from the schema input gets no type safety. This is in `decisions.md` as non-blocking but not in `debt.md`. | Add it to `debt.md` for the catalog step, or have the frontend type its query builder from the output type `ProductQuery`. |
| nit | packages/shared/tsconfig.esm.json:5 + package.json:11-14 | The ESM output uses extensionless relative imports, so the `import` condition fails under plain Node ESM. Verified: `import('@catalog/shared')` from apps/backend throws `ERR_MODULE_NOT_FOUND`. It works for Vite and vitest, and the backend uses the CJS `require` condition. Already recorded in `debt.md`. | Later: write `.js` extensions in the source, or use `rewriteRelativeImportExtensions` / nodenext for the ESM build too, so the `import` condition is safe for any consumer. |
| nit | package.json:11-12 | The `format` / `format:check` globs cover only `{apps,packages}/**`. Root files (`.github/workflows/ci.yml`, `package.json`, `.prettierrc`, `pnpm-workspace.yaml`, `CLAUDE.md`, `.claude/**`) are not checked. They are formatted today (checked manually), so the spec is met, but nothing keeps them that way. | `prettier --check .` with a `.prettierignore` (dist, coverage, pnpm-lock.yaml). |
| nit | packages/shared/package.json:27 | `typecheck` uses `tsconfig.json` (bundler resolution) only; the nodenext CJS config is checked only by `build`. Low impact, because CI runs `build`. | Optional: a `tsc -b tsconfig.build.json --noEmit`-style check, or accept it as is. |
| nit | packages/shared/tsconfig.json / tsconfig.esm.json | Both repeat `target` / `module` / `moduleResolution`. | Optional: have `tsconfig.esm.json` extend `./tsconfig.json` and override `noEmit` / `composite`. |
| nit | package.json:13-15 | Shared is built only by the root `pre*` hooks, so running a workspace script on its own from a clean clone (e.g. `pnpm --filter backend test`) fails to resolve `@catalog/shared`. Documented in `decisions.md`. | Optional: mention it in the README, or add a vitest alias. |
| nit | .github/workflows/ci.yml | No `permissions:` block, so the job uses the repository token's default scope. Action tags are not pinned by SHA (already in `debt.md`). Mainly for the security auditor. | Add `permissions: { contents: read }`. |

### Confirmed correct

- **Shared schemas:** match plan section 4 exactly and use the zod v4 API: `z.url()`, `z.strictObject`, `z.enum(ErrorCode)` on a const object, `z.coerce.number().int().positive()`.
- **`ProductQuerySchema` edge cases:**
  - A blank or whitespace `type` becomes undefined.
  - `search` is trimmed, blank becomes undefined, and the 100-character maximum applies after trimming.
  - Non-string input such as arrays (`?search=a&search=b`) is rejected by `z.string()`.
  - Unknown and wrong-case types are rejected, and unknown keys are stripped.
  - Tests cover all of these precisely, including issue paths.
- **`index.ts`:** re-exports every schema and its `z.infer` type. There are no hand-written contract types.
- **Dual build:**
  - `exports` map with `types` per condition, `sideEffects: false`, `zod` as a dependency and a `dist/esm/package.json` marker.
  - The backend resolves CJS correctly (`ProductIdParamSchema.parse('5')` returned 5 via require).
- **Backend build:** `tsconfig.build.json` keeps spec and test files out of `dist`, wired through `nest-cli.json`. `oxc: false` removes the Vite 8 warning, and SWC decorators still work (backend tests pass).
- **Repo config:** `.gitignore` is merged as the amended spec requires (`dist`, `.env.*`, `!.env.example`, `.idea/`, `.claude/settings.local.json`). `.nvmrc` is 22, `.prettierrc` sets singleQuote, and engines matches the spec.
- **Dependencies:** both apps depend on `@catalog/shared` `workspace:*` and on `zod ^4.3.6`. The controller, service and `App` use `StoreNameResponse`.
- **CI (AC-12):** runs the same five root scripts after a frozen install, with Node from `.nvmrc` and pnpm from `packageManager` (the action has no `version` input).
- **Code standards:**
  - No `any`, `@ts-ignore`, `as unknown as`, non-null assertions or `console.log` in the new code.
  - The existing `console.error` and the `as unknown as` in `App.test.tsx` predate this step; the latter is in `debt.md`.
- **MUI v9 and accessibility:** no UI changes beyond the type import.
- **Test quality:** tests assert exact values and issue paths, the AC-7 data test prints the issues when it fails, and there is no timing-based code.

### Summary

All five checks pass with no warnings, the built backend serves the endpoint, and no test files were changed. The implementation matches the spec closely, and the shared-contract edge cases are handled and tested. The only items are minor: the `App.tsx` response is typed but not validated, and the preprocess input type is `unknown`. Both should go into `debt.md`. The rest are build and format-coverage nits.

Relevant files:
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/packages/shared/src/catalog.ts
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/packages/shared/package.json
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/packages/shared/tsconfig.esm.json
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/frontend/src/App.tsx
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/package.json
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/.github/workflows/ci.yml
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/.claude/specs/01-foundation/debt.md

---

## Architecture auditor report

Scope: the uncommitted diff against HEAD (96505a9), every untracked file (`packages/shared/**`, `.github/workflows/ci.yml`, `.nvmrc`, `.prettierrc`, `apps/backend/tsconfig.build.json`), the step files, `CLAUDE.md` and the root configs. `PROMPTS.md` was ignored. I changed no files and no git state.

Checks I ran myself:

- `pnpm format:check`: passes.
- `pnpm lint`: passes on 3 projects.
- `pnpm -r run typecheck`: passes for shared, backend and frontend (frontend includes `tsconfig.node.json`).
- `pnpm -r run test`: passes. Shared 5 files / 74 tests, backend 4 / 7, frontend 1 / 2. No warnings were printed.
- Not run: `pnpm build` and a clean reinstall, because both write to the working tree.

### 1. Acceptance criteria

| AC | Status | Verified by |
|---|---|---|
| AC-1 | met | `packages/shared/src/product.test.ts` (ProductTypeSchema cases) passes; `product.ts:3` matches the plan exactly. |
| AC-2 | met | `product.test.ts` (ProductSchema / ProductListSchema) passes; `product.ts:6-12` matches the plan exactly. |
| AC-3 | met | `catalog.test.ts`: 20 cases pass, including blank type, 100 characters padded with spaces, and 101 characters after trimming. `catalog.ts:4-14` uses `z.preprocess` (blank becomes undefined, trim first, then `max(100)`). |
| AC-4 | met | `wishlist.test.ts` (ProductIdParamSchema) passes; `wishlist.ts:9` is `z.coerce.number().int().positive()`. |
| AC-5 | met | `wishlist.test.ts` (AddToWishlistSchema) passes; `wishlist.ts:4-6` uses `z.strictObject`. |
| AC-6 | met | `errors.test.ts` passes; `errors.ts:3-23` defines the `ErrorCode` const (value equals key), `z.enum(ErrorCode)` and `ApiErrorSchema` as specified. |
| AC-7 | met | `apps/backend/src/data/products.data.spec.ts` passes (parses, ids unique). |
| AC-8 | met | Scaffold specs and `store-name.contract.spec.ts` pass. By review, `app.controller.ts:2,10`, `app.service.ts:2,6` and `App.tsx:2,17` use `import type { StoreNameResponse } from '@catalog/shared'`. |
| AC-9 | partial (only the clean-state part is unverified by me) | format, lint, typecheck and test are green locally with no warnings. The clean-state install and `pnpm build` rely on `progress.md`; the design supports them (the `pre*` hooks build shared, and topological `-r` ordering covers build). |
| AC-10 | not verified by me | `progress.md` reports pass. The wiring looks right: root `predev` builds shared, then `pnpm --parallel -r run dev` includes shared's `tsc -b --watch`. |
| AC-11 | partial | Confirmed `apps/backend/dist` contains no spec or test files (`tsconfig.build.json` plus `nest-cli.json` `compilerOptions.tsConfigPath`). I could not cleanly test `node apps/backend/dist/main`: port 3000 was already held by another node process (pid 59402). The curl returned `{"name":"The Tech Library"}`, probably from that existing process. |
| AC-12 | met | Review of `.github/workflows/ci.yml`: push and pull_request triggers; `pnpm/action-setup@v4` with no `version` (reads `packageManager`); `setup-node` with `node-version-file: .nvmrc` and `cache: pnpm`, after pnpm setup; frozen install; then format:check, lint, typecheck, test, build. |

The plan tasks outside the ACs are all met:

- **Task 1:**
  - `.gitignore` is merged with all listed entries, including `!.env.example`.
  - `engines.node` is `^20.19.0 || >=22.13.0`.
  - `.nvmrc` is `22`, and `.prettierrc` has `singleQuote`.
  - The format globs cover `{apps,packages}`.
- **Task 2:** every package has a `typecheck` script, and the root `typecheck` runs `pnpm -r run typecheck`.
- **Task 3:** `tsconfig.build.json` excludes spec and test files. `oxc: false` (`apps/backend/vitest.config.ts:6`) removes the warning, and SWC still runs.
- **Task 4:**
  - Dual build via composite esm/cjs configs.
  - The exports map has per-condition `types`.
  - `sideEffects: false` is set, and zod is a dependency.
  - All five scripts are present.
- **Task 5:** both apps declare `workspace:*` and `zod ^4.3.6`.
- **Task 6:** lint covers 3 packages.
- **Task 7:** the CI workflow exists (`.github/workflows/ci.yml`).

### 2. Findings

No blocker or major findings.

| Severity | File:line | Issue | Suggested fix |
|---|---|---|---|
| minor | `pnpm-lock.yaml` (diff) | The lockfile change is wider than the new importer: transitive peer resolutions of `@types/node` moved from 22.19.17 to 25.5.2, and `@types/node@22.19.17` and `undici-types@6.21.0` were dropped. Nothing breaks, but `decisions.md` ("No new third-party packages") and `progress.md` ("Lockfile updated once (new importer)") don't mention it. | Add a line to `progress.md` / `decisions.md` saying pnpm deduped `@types/node` to 25.5.2 because `packages/shared` declares `^25.5.2`. Or, if a smaller diff is preferred, give shared the `@types/node` range the frontend toolchain previously resolved. |
| minor | `packages/shared/tsconfig.json:4-6` | `pnpm typecheck` checks shared only with `bundler` resolution; the CJS/nodenext variant (`tsconfig.cjs.json`) is checked only during `build`. A future import valid under bundler but invalid under nodenext would pass typecheck and fail later at build. | Make shared's `typecheck` run `tsc -b tsconfig.build.json --noEmit`-equivalent checks for both configs (e.g. `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.cjs.json`, with composite/noEmit adjusted). Or record in `decisions.md` that build is the nodenext gate. |
| nit | `packages/shared/package.json:29` | Lint covers only `src/**/*.ts`. `scripts/write-esm-marker.mjs` and `vitest.config.ts` are not linted, while `format:check` does cover them. | Widen the glob, e.g. `eslint "src/**/*.ts" "scripts/**/*.mjs" vitest.config.ts`, or accept and note it. |
| nit | `packages/shared/package.json:6-8` | The top-level `main`, `module` and `types` duplicate the `exports` map, and `module` is a non-standard field. Two descriptions of the entry points can drift apart. | Keep only `exports`, plus `main`/`types` as legacy fallbacks if wanted; drop `module`. |
| nit | `package.json:11-12` | `format:check` doesn't cover root files (`.github/**/*.yml`, `package.json`, `CLAUDE.md`, `.claude/**/*.md`). The plan only asks for `apps` and `packages`, so this is not a deviation. | Optional: `prettier --check .` with a `.prettierignore`. |

### Verified as fine

- **Contract:**
  - All shared schemas match the plan literally and use the zod v4 API (`z.url()`, `z.strictObject`, `z.enum(constObject)`).
  - The error codes match the `CLAUDE.md` table and live only in shared.
  - Every exported type is `z.infer`; nothing is redeclared by hand.
  - `index.ts` re-exports all modules.
- **Dependency direction:** `packages/shared` imports only `zod` (plus `node:fs` in a build script). The apps import shared only as `import type`, so nothing leaks into the runtime bundle in this step.
- **Single source of truth:**
  - The `{ name: string }` inline types are gone.
  - The zod range is identical (`^4.3.6`) in all three packages.
  - The shared build order is defined once: the root `pre*` hooks each call the same `pnpm --filter @catalog/shared run build`.
- **Scope:**
  - No feature code, endpoints or UI changes beyond the type swap.
  - No new third-party packages (apart from the lockfile dedupe above).
  - The deviations (extra `pretypecheck`/`pretest`, `.gitignore` merge, per-condition `types`, preprocess input type) are recorded in `progress.md` and `decisions.md` with reasons.
  - Known gaps are in `debt.md`: `as unknown as` in `App.test.tsx`, actions pinned by tag rather than SHA, and the extensionless ESM output.
- **Evolvability:**
  - `ProductsResponseSchema` and `WishlistResponseSchema` are separate envelopes, so pagination can be added to products alone.
  - The `{ items }` / `{ item }` envelopes leave room for metadata.
  - There are no speculative abstractions.
  - The `z.preprocess` input type (`unknown`) is a known, recorded trade-off for step 03's query pipe.

### Summary

Step 01 meets AC-1 to AC-8 and AC-12. My local runs of format:check, lint, typecheck and test are green with no warnings. I could not independently verify `pnpm build`, the clean-state install, `pnpm dev` (AC-10) or `node apps/backend/dist/main` (AC-11, port 3000 was occupied); those rest on `progress.md`. The structure, contract and dependency direction follow `CLAUDE.md`. The findings are two minor items (an unrecorded lockfile dedupe; shared typecheck not covering the nodenext config) and three nits. None blocks the definition of done.

Relevant files:
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/packages/shared/src/catalog.ts
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/packages/shared/src/errors.ts
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/packages/shared/package.json
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/packages/shared/tsconfig.json
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/package.json
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/pnpm-lock.yaml
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/.github/workflows/ci.yml
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/tsconfig.build.json
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/apps/backend/vitest.config.ts
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/.claude/specs/01-foundation/progress.md
- /Users/kyrylo/Downloads/Bell_IPDev_FulLStack_Takehome_Interview_Challenge/.claude/specs/01-foundation/decisions.md

## Re-audit after fixes

Scope: the uncommitted diff only (`git diff HEAD` plus the untracked `.prettierignore`). Auditors: `security-auditor` and `quality-auditor`, run in parallel and read-only.

### Security re-audit (uncommitted diff only)

**Scope:** `git diff HEAD` (12 modified files) plus the untracked `.prettierignore`. Behaviour was tested with `node` against `packages/shared/dist/cjs`, which was rebuilt from the current `src`.

#### Amendments verified

| Amendment | Result |
| --- | --- |
| Image scheme limited to http(s) (`packages/shared/src/product.ts:11`) | **OK.** Rejected: `javascript:alert(1)`, `JAVASCRIPT:…`, `" javascript:…"`, `"\tjavascript:…"`, `"\u001fjavascript:…"`, `"java\nscript:…"`, `"jav\tascript:…"`, `data:image/png;base64,…`, `data:text/html,…`, `vbscript:`, `ftp://`, `file:///etc/passwd`, `blob:https://…`, and `http://` with no host. |
| Case-insensitive scheme | **OK.** `HTTPS://…` and `HtTp://…` are accepted. |
| Protocol-relative URLs rejected | **OK.** `//example.com/a.jpg` is rejected. |
| Canonical product id (`packages/shared/src/wishlist.ts:9-13`) | **OK.** Accepted: `"1"`, `"5"`, `"9007199254740991"` (parsed to the number). Rejected: `"0"`, `"05"`, `"+5"`, `"-5"`, `" 5 "`, `"5\n"`, `"5\r"`, `"1e3"`, `"0x10"`, `"5.0"`, `""`, Arabic-Indic and full-width digits, `"9007199254740992"`, `"99999999999999999999"`, and non-string inputs (`5`, `null`). |
| CI `permissions: contents: read` (`.github/workflows/ci.yml:9-10`) | **OK.** Set on the only job. No secrets, no remote-code downloads. |
| `.prettierignore` | **OK.** Only excludes build output, the lockfile, tsbuildinfo, coverage and the verbatim logs. |

The other changes (tsconfig, `package.json` scripts, ESLint Node globals, the quote change in the agent files, log and spec docs) have no security impact. The diff adds no dependencies and no lockfile changes.

#### Findings

| Severity | File:line | Issue | Recommendation |
| --- | --- | --- | --- |
| nit | `packages/shared/src/product.ts:11` | `z.url()` parses with WHATWG `URL`, which strips leading C0 control characters and tabs/newlines, so some non-canonical strings pass and are kept as-is: `"\u0000https://e.com"`, `"https\t://e.com"`, `"https://e.com/\u0000"`, `https:e.com`, `https:/e.com`. Browsers parse these the same way, so the result is still an http(s) URL; this does not bypass the scheme check, and the data comes from the trusted local product file. Values like `https://e.com/"onerror="…` are only safe while rendered as an attribute (React `src`). | Optional hardening: add `.regex(/^https?:\/\/[^\s\u0000-\u001f]+$/i)`, or `z.url({ protocol: /^https?$/i, normalize: true })`. Keep rendering images only through `src` / MUI props. |

**No blocker, major or minor findings.** Security verdict: ready to commit: yes.

### Quality re-audit (uncommitted diff only)

#### Checks (run from the repo root)

- `pnpm format:check`: pass.
- `pnpm lint`: pass. It ran on shared, backend and frontend, then on `eslint.config.mjs`, with 0 warnings.
- `pnpm typecheck`: pass. Shared now checks `tsconfig.json`, `tsconfig.esm.json` and `tsconfig.cjs.json`.
- `pnpm test`: pass. 92 shared, 7 backend and 2 frontend tests.
- `pnpm build`: pass with no warnings. `dist/esm` still contains the `.js`/`.d.ts`/maps and the `{ "type": "module" }` marker.

#### Amendment coverage

| Amendment | Status |
| --- | --- |
| Image limited to http(s), case-insensitive, protocol-relative URLs rejected | Done (`z.url({ protocol: /^https?$/i })`), covered by tests |
| Canonical id, safe-integer bound, `"5\n"` rejected | Done (regex → `transform(Number)` → `refine(Number.isSafeInteger)`), covered by tests |
| CI `permissions: contents: read` | Done (job level) |
| Shared typecheck covers ESM and CJS | Done |
| `tsconfig.esm.json` extends `tsconfig.json` without repeating options | Done. Build output unchanged. |
| `module` field removed | Done |
| Lint covers `scripts/*.mjs` and config files | **Partly done.** Covered: shared `scripts/*.mjs`, shared `vitest.config.ts`, root `eslint.config.mjs`. Not linted: `apps/backend/vitest.config.ts`, `apps/frontend/vite.config.ts`, `apps/frontend/vitest.config.ts` (they lint clean by hand). |
| `prettier .` with `.prettierignore` | Done. `*.tsbuildinfo` added and recorded as a deviation. |

#### Test integrity

`git diff HEAD --stat` on the test globs is empty. No `.skip`/`.only`/`.todo` added, no test config changed.

#### Findings

| Severity | File:line | Issue | Recommendation |
| --- | --- | --- | --- |
| minor | apps/backend/package.json:12, apps/frontend/package.json:47 | Lint does not cover the app config files (`apps/backend/vitest.config.ts`, `apps/frontend/vite.config.ts`, `apps/frontend/vitest.config.ts`). `progress.md` and `decisions.md` call the item done without recording the gap. | Add `"*.ts"` to the backend and frontend lint scripts with Node globals for those files, or record the narrower scope as a deviation. |
| minor | eslint.config.mjs:25 | `packages/shared/**/*.{mjs,ts}` gives Node globals to `packages/shared/src/**` too, which is isomorphic code consumed by the frontend. | Narrow to `['packages/shared/scripts/**/*.mjs', 'packages/shared/*.ts']`. |
| minor | packages/shared/src/wishlist.ts:9-13 | `regex` and `refine` have no custom messages; clients get `"Invalid string: must match pattern /^[1-9]\d*$/"` (exposes the regex) or `"Invalid input"` through `ApiError.details`. | Add messages, e.g. `'Must be a positive integer'` and `'Must be a safe integer'`. |
| nit | packages/shared/src/product.ts:11 | Scheme failure only says `"Invalid URL"`. | Optional: `error: 'Image must be an http(s) URL'`. |
| nit | .claude/specs/01-foundation/decisions.md:70 | Lint decision does not mention the uncovered app config files. | Update when the first finding is resolved. |

No blocker or major findings.

### Merged findings

| # | Severity | Source | File:line | Issue | Recommendation |
| --- | --- | --- | --- | --- | --- |
| R-1 | minor | quality | apps/backend/package.json:12, apps/frontend/package.json:47 | Lint amendment only partly met: app config files (`vite.config.ts`, `vitest.config.ts`) are not linted; step docs do not record the gap. | Extend backend/frontend lint globs to `*.ts` with Node globals, or record as a deviation. |
| R-2 | minor | quality | eslint.config.mjs:25 | Node globals block also covers isomorphic `packages/shared/src/**`. | Narrow the glob to shared scripts and root config files. |
| R-3 | minor | quality | packages/shared/src/wishlist.ts:9-13 | Product id errors expose the regex or say only "Invalid input" in `ApiError.details`. | Add user-facing messages to `regex` and `refine`. |
| R-4 | nit | security | packages/shared/src/product.ts:11 | Non-canonical http(s) URLs (leading control chars, embedded tab, `https:e.com`) pass and are stored as-is; no scheme bypass. | Optional: `normalize: true` or a stricter regex. |
| R-5 | nit | quality | packages/shared/src/product.ts:11 | Scheme failure message is the generic "Invalid URL". | Optional custom error message. |
| R-6 | nit | quality | .claude/specs/01-foundation/decisions.md:70 | Lint decision omits the app config gap. | Update with R-1. |

No blocker or major findings. All five root checks green with no warnings; no test file changed.

**Ready to commit: yes**

The minor findings (R-1 to R-3) do not block the commit under the definition of done. They should be fixed in a follow-up fix round or recorded in `debt.md`.
