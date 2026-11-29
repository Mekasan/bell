---
name: testing
description: How to write and structure tests in this repo with Vitest, Testing Library, Nest testing and supertest — philosophy, locator priority, mocking boundaries, required cases. Use whenever writing or changing tests.
---

# Testing rules

## Philosophy

- Confidence over coverage. Test behaviour through public interfaces, not implementation details (internal state, CSS classes, MUI internals).
- One reason to fail per test. No snapshot tests. No arbitrary timeouts or sleeps.
- `describe` names the unit under test; `it` describes the behaviour in plain English.
- File naming: backend `*.spec.ts`, frontend `*.test.ts(x)`.

## Frontend

- Locator priority: `getByRole` (with `name`) → `getByLabelText` → `getByText` → `getByTestId`.
  Test ids only for containers without a role or accessible name, imported from `src/shared/test-ids.ts`.
- Interactions with `@testing-library/user-event`; async assertions with `findBy*` / `waitFor`.
- Render through `renderWithProviders` from `src/shared/test-utils`: a fresh `QueryClient` per test (`retry: false`), `MemoryRouter` with initial entries, theme and notifications providers.
- Mocking boundary:
  - component and hook tests mock the feature API module (`vi.mock('../api')`);
  - the HTTP client is tested on its own with a stubbed `fetch` (`vi.stubGlobal`), covering 2xx, non-2xx with an `ApiError` body, a non-JSON error body, a network failure and a response that fails schema validation.
- Optimistic updates are tested at the hook level: cache updated before the request resolves, rolled back on failure, not rolled back on the "already in desired state" errors.

## Backend

- Unit tests: services and repositories as plain instances or through `Test.createTestingModule` with real providers.
- e2e tests: build the app from `AppModule`, apply the same global setup as `main.ts` through the shared `configureApp(app)` function, then use supertest.
  Create a new app per test so the in-memory wishlist starts empty.
- Assert the status code and the body. Parse bodies with the shared schemas (`ProductsResponseSchema.parse(res.body)`, `ApiErrorSchema.parse(res.body)`).
- Required cases per endpoint: happy path, validation error (400 + code + details), each domain error (404/409), and the unified error shape.
