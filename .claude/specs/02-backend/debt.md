# 02-backend — debt

Items deliberately deferred, with the reason and the suggested follow-up.

- **Body-size limit is the parser default.** Request-body errors (oversized body 413, unsupported charset or encoding 415, undecodable body 400) are mapped to `ApiError` with `VALIDATION_ERROR` (AC-16); the limit stays at the JSON parser's default of 100 kb. Follow-up: make it configurable if a route ever needs larger bodies.
- **Other 4xx `HttpException`s use `VALIDATION_ERROR`.** `ErrorCode` has no code for 401/403/405; they keep their status but carry `VALIDATION_ERROR`. Follow-up: extend the shared `ErrorCode` when such routes exist.
- **`Route not found` for every `NotFoundException`.** 404 `Route not found` is used for every `NotFoundException`; domain 404s go through `AppException`, so revisit only if a resource 404 is ever raised as `NotFoundException`.
- **Synchronous `WishlistRepository`.** `WishlistRepository` is synchronous; make it async when it moves to a database.
- **`blankToUndefined` duplicated.** `blankToUndefined` is duplicated in shared (`catalog.ts`) and backend config (`env.schema.ts`) — acceptable, they validate different inputs.
- **Gzip-bomb test cannot pass as written.** See `decisions.md` › "Audit fixes — implement phase" › "Test defect"; the production behaviour is verified by curl. Follow-up: fix the test body encoding in the tests phase.
- **Nest app options set twice.** main.ts and test-utils/create-test-app.ts set the Nest app options separately; share one exported options constant so they cannot drift. Today AC-21 on main.ts is verified by curl, not by a test.

### Open final-check findings (deferred at step close)

- **Listen errors are logged twice.** On `EADDRINUSE`, `[NestApplication]` logs the error and the catch in `main.ts` logs it again with the stack; the comment in `main.ts:30` and `progress.md` claim Nest does not log listen errors. Follow-up: correct the comment and progress.md, or skip the second log for errors Nest already reported.
- **Stale "gzip-bomb test cannot pass" entry.** The entry above is outdated: the re-audit tests phase fixed the test and it passes. Follow-up: remove that entry.
- **Compression-error check is loose and partly untested.** `isDecompressionError` in `request-body-error.ts` matches any `Z_*` / `ERR__ERROR_*` code without `status === 400`; only gzip is tested, not deflate, brotli or the negative cases. Follow-up: require `status === 400`, add deflate/brotli and negative tests, and say in progress.md that deflate/brotli were checked by curl only.
- **Superseded decision not marked.** decisions.md › "Audit fixes — implement phase" still states "Any error with a 4xx numeric `status` is a body error". Follow-up: mark it "(superseded by Re-audit — implement phase)".
- **Unreachable allowlisted error types.** `entity.verify.failed` and `parameters.too.many` cannot occur today (no `verify` option, urlencoded parser off). Follow-up: drop them or keep them with a comment when those parsers or options are enabled.
- **Expected 4xx after headers sent is not logged.** `api-exception.filter.ts` returns silently for an expected 4xx or `AppException` when headers were already sent (unexpected errors and 5xx are still logged). Follow-up: add a `debug`/`warn` log if this case ever needs diagnosing.
