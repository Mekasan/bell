# 04-readme — decisions

## Time spent from commit timestamps

- **Context:** the prompt asks for time derived from git commit timestamps, first to last commit.
- **Options:** report the raw first-to-last span only; report the span plus the active working windows visible in the history.
- **Choice:** both. The raw span (29 Nov 16:39 → 30 Nov 13:22) includes a night, so on its own it overstates the work; the commit clusters show two working sessions.
- **Reason:** most conservative reading that is still accurate: the raw figure is given as asked, and the active estimate is labelled approximate.

## Error example in the README

- **Choice:** the example is a real response captured from the running backend during verification (`GET /api/products?type=Toys`), not a hand-written one.
- **Reason:** the README must not drift from actual behaviour.
