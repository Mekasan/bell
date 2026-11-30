# 05-mutation — debt

Items deliberately deferred, with the reason and the suggested follow-up.

- **The SWC blocker did not occur.** The backend runs under Stryker with the existing `unplugin-swc` vitest config; nothing is deferred for it.
- **Real test gaps from the mutation run** (listed with the untested behaviour in `progress.md`, class b). This phase must not change tests. Follow-up: a tests phase for these gaps, then raise `thresholds.break` to the new score rounded down to 5.
- **Frontend mutation testing.** Out of scope for this step; listed under improvements in the README.
- **Mutation testing in CI.** Not in `pnpm test` or the push/PR workflow because of runtime (see `decisions.md`). Follow-up: a scheduled or manually triggered CI job that runs `pnpm mutation`, caching `reports/stryker-incremental.json` between runs.
- **Timeout-detected mutants** (41 in the backend) count as detected and leave a 0.90-point margin above `break: 85` (see `decisions.md`). Follow-up: close the backend gaps to widen the margin.
