# 01-foundation — progress

## Baseline

Recorded on the untouched scaffold, after deleting `apps/frontend/dist`, before any step-01 change. Node v22.22.0, pnpm 9.12.0 (via corepack).

| Command                         | Result | Notes                                                                                                                                                                     |
| ------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `corepack enable`               | pass   | Corepack downloaded pnpm 9.12.0 as pinned in `packageManager`.                                                                                                            |
| `pnpm install --ignore-scripts` | pass   | 538 packages resolved, lockfile unchanged.                                                                                                                                |
| `pnpm test`                     | pass   | frontend: 1 file, 2 tests; backend: 2 files, 4 tests. Backend vitest warns: "`esbuild` option is set to false, but `oxc` option was not set to false".                    |
| `pnpm lint`                     | pass   | backend and frontend lint clean (2 of 3 workspace projects; the root has no `lint` script).                                                                               |
| `pnpm build`                    | pass   | backend `nest build`; frontend `tsc -b && vite build` (Vite 8.0.8). The rebuilt `apps/frontend/dist` is byte-identical to the shipped one (`index-Cu5ZDVql.js`, no diff). |

Side effects of the baseline build: `apps/backend/dist/` (including compiled `*.spec` files), `apps/frontend/dist/` and `tsconfig.tsbuildinfo` in both apps. There is no `.gitignore` yet (step-01 task 1).

## Done

## Deviations from plan
