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
