import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '../shared/api/api-error';

const QUERY_STALE_TIME_MS = 30_000;
const MAX_RETRIES = 1;

function isClientError(error: unknown): boolean {
  return error instanceof ApiError && error.status >= 400 && error.status < 500;
}

/** Client errors (4xx) will not succeed on retry; anything else is retried once. */
export function shouldRetryQuery(
  failureCount: number,
  error: unknown,
): boolean {
  return !isClientError(error) && failureCount < MAX_RETRIES;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetryQuery, staleTime: QUERY_STALE_TIME_MS },
      mutations: { retry: false },
    },
  });
}
