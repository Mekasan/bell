# 03-frontend — debt

Items deliberately deferred, with the reason and the suggested follow-up.

## Resolved

- **Root `engines` allows Node versions React Router 8 does not support.** `package.json` declared `^20.19.0 || >=22.13.0`; `react-router@8` requires `>=22.22.0`. Resolved in the implement phase by the plan amendment: root `engines.node` is `>=22.22.0`; `.nvmrc` stays `22` (see `decisions.md` › "Implement phase: Node engine range").
