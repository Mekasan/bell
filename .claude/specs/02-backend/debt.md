# 02-backend — debt

Items deliberately deferred, with the reason and the suggested follow-up.

- **Body-size limit is the parser default.** Request-body errors (oversized body 413, unsupported charset or encoding 415, undecodable body 400) are mapped to `ApiError` with `VALIDATION_ERROR` (AC-16); the limit stays at the JSON parser's default of 100 kb. Follow-up: make it configurable if a route ever needs larger bodies.
- **Other 4xx `HttpException`s use `VALIDATION_ERROR`.** `ErrorCode` has no code for 401/403/405; they keep their status but carry `VALIDATION_ERROR`. Follow-up: extend the shared `ErrorCode` when such routes exist.
- **`Route not found` for every `NotFoundException`.** 404 `Route not found` is used for every `NotFoundException`; domain 404s go through `AppException`, so revisit only if a resource 404 is ever raised as `NotFoundException`.
- **Synchronous `WishlistRepository`.** `WishlistRepository` is synchronous; make it async when it moves to a database.
- **`blankToUndefined` duplicated.** `blankToUndefined` is duplicated in shared (`catalog.ts`) and backend config (`env.schema.ts`) — acceptable, they validate different inputs.
- **Gzip-bomb test cannot pass as written.** See `decisions.md` › "Audit fixes — implement phase" › "Test defect"; the production behaviour is verified by curl. Follow-up: fix the test body encoding in the tests phase.
- **Nest app options set twice.** main.ts and test-utils/create-test-app.ts set the Nest app options separately; share one exported options constant so they cannot drift. Today AC-21 on main.ts is verified by curl, not by a test.
