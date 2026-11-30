# 03-frontend — debt

Items deliberately deferred, with the reason and the suggested follow-up.

- **Root `engines` allows Node versions React Router 8 does not support.** `package.json` declares `^20.19.0 || >=22.13.0`; `react-router@8` requires `>=22.22.0`. Local and CI Node (22.22.0 / `.nvmrc` `22`) are fine. Follow-up: raise the root `engines` to `>=22.22.0` (and pin `.nvmrc` to a 22.22+ version) in the implement phase or step 04, with the README.
