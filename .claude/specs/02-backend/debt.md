# 02-backend — debt

Items deliberately deferred, with the reason and the suggested follow-up.

- **Other body-parser errors.** Only `entity.parse.failed` gets the unified error shape. An oversized body (`entity.too.large`, 413) or an unsupported charset still reaches Express's default handler for non-Nest errors, which does not use `ApiError`. Follow-up: map these in the same middleware, with a body-size limit and an error code for it (the code list is fixed in the contract).
- **Other 4xx `HttpException`s use `VALIDATION_ERROR`.** `ErrorCode` has no code for 401/403/405; they keep their status but carry `VALIDATION_ERROR`. Follow-up: extend the shared `ErrorCode` when such routes exist.
