# 01-foundation — decisions

Decisions taken during this step: context, options considered, choice, reason.

## Contract chosen by tests

- **Shared test layout.** One test file per source module (`product`, `catalog`, `wishlist`, `errors`, `store`) under `packages/shared/src/*.test.ts`, each importing only from `./index` as the plan requires. Tests import `describe`/`it`/`expect` from `vitest` explicitly, so they do not rely on `globals: true` in the shared vitest config.
- **`ErrorCode` values.** The plan names the keys but not the values. Tests require each value to equal its key (`ErrorCode.NOT_FOUND === 'NOT_FOUND'`), because `ApiError.code` on the wire is the code string. Key order is not asserted.
- **Issue paths.** Where a single field is invalid, tests assert the zod issue path (`['id']`, `['search']`, `[1, 'id']`, …) and that no other issue is raised. Step 03 turns these paths into `details[].path`, so they are part of the contract. Verified against zod 4.3.6: `z.number().int().positive()` raises exactly one issue for `0`, `-1` and `1.5`.
- **Unspecified edges left open.** Not asserted, so the implementer can follow the plan literally: an empty `type` (`?type=`), and whether the 100-character limit applies before or after trimming (tests only use untrimmed strings of 100 and 101 characters).
- **AC-8 runtime check.** Besides the unchanged scaffold tests, `apps/backend/src/store-name.contract.spec.ts` checks that the `AppController` response parses with the shared `StoreNameResponseSchema`. It is a new file so the existing scaffold suites stay green during the red phase. The type swap itself (`StoreNameResponse` in the controller, service and `App`) is structurally the same as `{ name: string }`, so a test cannot detect it; that part stays with review.
- **Formatting.** The repo has no Prettier config, and Prettier's defaults (double quotes) fail every existing scaffold file. The new test files use the scaffold's style (single quotes, trailing commas), which equals Prettier with `singleQuote: true`. The implementer is expected to add that setting (see open question in `progress.md`).

## Spec amendment (reopened tests phase)

- **Empty `type` is no filter.**
  - Context: the original plan did not say what `?type=` means, so the tests left it open.
  - Options: reject it with `VALIDATION_ERROR`; treat it as not provided.
  - Choice: an empty or whitespace-only `type` becomes `undefined` (no filter).
  - Reason: consistent with a blank `search` becoming `undefined`; a form or link that sends an empty parameter means "no filter", not an invalid request.
- **Search length is checked after trimming.**
  - Context: the original plan did not say whether the 100-character limit applies before or after trimming.
  - Options: limit the raw string; limit the trimmed string.
  - Choice: the limit applies after trimming, so 100 characters surrounded by spaces are accepted and 101 characters after trimming are rejected.
  - Reason: padding is not part of the user's query, and the trimmed value is what the server actually searches with.
- **Prettier config is part of the spec.** The open question from the tests phase is resolved in task 1: a root `.prettierrc` with `"singleQuote": true`, and `format` / `format:check` cover `packages/**`. The "Unspecified edges left open" and "Formatting" notes above are superseded by these entries.

## Implement phase

- **Shared build order for typecheck and test.** Context: apps consume `@catalog/shared` from `dist`, and `pnpm -r run typecheck|test` does not build. Options: vitest/tsconfig path aliases to shared source; build shared in root `pre*` scripts. Choice: root `pretypecheck`, `pretest`, `predev` run the shared build. Reason: apps are tested against the real published shape (exports map, CJS and ESM), no alias drift.
- **Shared dual build.** Two composite tsconfigs (`tsconfig.esm.json`, `tsconfig.cjs.json`) driven by `tsc -b tsconfig.build.json` (also gives a portable `--watch` for both outputs); `tsBuildInfoFile` lives inside `dist` so deleting `dist` is a clean reset. CJS uses `nodenext`, ESM uses `bundler` resolution (extensionless imports, consumed only by Vite/vitest). A tiny `scripts/write-esm-marker.mjs` writes `dist/esm/package.json` with `"type": "module"`.
- **Per-condition types in `exports`.** `import` and `require` each carry their own `types`; a single top-level `types` made nodenext backend resolve the ESM declarations and fail.
- **`ProductQuerySchema` via `z.preprocess`.** `type` blank becomes `undefined`; `search` is trimmed, blank becomes `undefined`, then `max(100)` applies to the trimmed value. Parsed output type is `{ type?: ProductType; search?: string }`; the raw input type is `unknown` (the open question from the tests phase, not blocking).
- **Backend vitest warning.** `oxc: false` in `vitest.config.ts`: unplugin-swc sets `esbuild: false`, and Vite 8 wants `oxc` disabled as well; SWC still does the decorator transform (backend tests pass).
- **Dependencies.** No new third-party packages. `packages/shared` declares `zod` (already in the lockfile, same `^4.3.6`) and the dev tools already used elsewhere (`typescript`, `vitest`, `@types/node`, same ranges). Apps gain `zod` (same range) and the workspace link.

## Amendments from the audit

- **Image URLs are limited to `http` / `https`.**
  - Context: `z.url()` accepts any scheme, including `javascript:` and `data:`; the frontend renders `image` into `img src`.
  - Options: keep `z.url()`; restrict the protocol in the schema.
  - Choice: restrict to `http` and `https` in `ProductSchema`.
  - Reason: prevents unsafe URLs from reaching `img src`; the contract is the single place every product passes through.
- **Product ids must be canonical.**
  - Context: `z.coerce.number()` accepts `"0x10"`, `"1e3"`, `" 5 "`, `"+5"` and `"05"`, so several paths address the same resource.
  - Options: keep coercion; accept only a canonical positive integer string.
  - Choice: canonical only (digits, no leading zero, no sign, no whitespace); anything else is `VALIDATION_ERROR`.
  - Reason: canonical ids make the API predictable — one id, one URL.
- **CI, typecheck, lint and format hygiene.** Least-privilege `permissions: contents: read` in CI; shared typecheck covers both build configs so the CJS output cannot drift; one Prettier scope (`prettier .` plus `.prettierignore`) so no tracked file escapes formatting. These follow the audit findings; no alternatives were seriously considered.
- **`@types/node` deduplicated.** pnpm deduplicated `@types/node` from 22.19.17 to 25.5.2 when the shared package was added; no code impact.
- **Product ids are bounded to safe integers.**
  - Context: a digits-only check accepts `"9007199254740992"` and `"99999999999999999999"`; beyond `Number.MAX_SAFE_INTEGER` JavaScript numbers lose precision, so `"9007199254740992"` and `"9007199254740993"` both become `9007199254740992`.
  - Options: accept any digit string; bound the parsed value to `Number.MAX_SAFE_INTEGER`; keep ids as strings.
  - Choice: reject anything above `Number.MAX_SAFE_INTEGER` with `VALIDATION_ERROR`; the digit check is fully anchored, so `"5\n"` is rejected too.
  - Reason: two different ids must never map to the same number; this completes the "one id, one URL" rule above.
- **Image scheme check is case-insensitive; protocol-relative URLs are rejected.**
  - Context: URL schemes are case-insensitive (RFC 3986), so `HTTPS://…` is a valid https URL; `//host/a.jpg` has no scheme and inherits the page's.
  - Options: exact-case match; case-insensitive match; additionally allow protocol-relative URLs.
  - Choice: case-insensitive `http` / `https`; protocol-relative URLs rejected.
  - Reason: follows the URL standard without widening the allow-list; data in the contract must name its scheme explicitly.
- **Verbatim logs are not reformatted.**
  - Context: `prettier .` rewrites `PROMPTS.md` (fence of the `Step 01 — Audit` entry) and the merged `audit.md` files, which already fail `format:check` at HEAD.
  - Options: reformat them; exclude them in `.prettierignore`.
  - Choice: exclude `PROMPTS.md` and `.claude/specs/**/audit.md`.
  - Reason: they are verbatim logs; earlier entries must not be rewritten, by hand or by a formatter.

## Audit fixes: id schema and lint scope

- Decision: `ProductIdParamSchema` uses a digit regex, `transform(Number)` and `refine(Number.isSafeInteger)` rather than `z.coerce.number()`. Reason: coercion accepts `"0x10"`, `"1e3"`, `" 5 "`; the explicit canonical regex plus safe-integer refine is the strictest and simplest.
- Decision: root lint is `pnpm -r run lint && eslint eslint.config.mjs`; shared lint adds `scripts/*.mjs` and `*.ts`. Reason: `pnpm -r` skips the root package, so the root config needs its own call.

## Step close: re-audit findings

- **R-1 fixed — app config files are linted.** Backend and frontend `lint` scripts add `"*.ts"`, so `apps/backend/vitest.config.ts`, `apps/frontend/vite.config.ts` and `apps/frontend/vitest.config.ts` are linted; `apps/frontend/*.config.ts` gets Node globals (backend files already had them). This also closes R-6 (the lint decision above omitted the app config gap).
- **R-2 fixed — shared `src` stays environment-neutral.** Node globals apply only to `packages/shared/scripts/**/*.mjs` and `packages/shared/*.{mjs,ts}`; `packages/shared/src/**` gets neither Node nor browser globals, because it also runs in the browser.
- **R-3 moved to step 02.**
  - Context: product id errors expose the regex or say only "Invalid input" in `ApiError.details`.
  - Options: add custom messages in the shared schemas now; build user-facing details where the backend maps zod issues to `ApiError.details`.
  - Choice: step 02.
  - Reason: step 02 builds `details` from zod issues, so the wording belongs to that mapping and its tests; R-5 follows the same path.
