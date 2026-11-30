import { ApiErrorSchema } from '@catalog/shared';
import type { z } from 'zod';
import { env } from '../config/env';
import { ApiError } from './api-error';

async function send(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${env.VITE_API_URL}${path}`, init);
  } catch (error) {
    // A cancelled request is not a failure the user should hear about.
    if (init?.signal?.aborted) throw error;
    throw new ApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'The request could not be sent.',
      cause: error,
    });
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  const parsed = ApiErrorSchema.safeParse(await readJson(response));
  if (parsed.success) {
    const { code, message, details } = parsed.data;
    return new ApiError({ status: response.status, code, message, details });
  }
  return new ApiError({
    status: response.status,
    code: 'INTERNAL_ERROR',
    message: `Unexpected error response (${response.status}).`,
  });
}

function invalidResponse(response: Response): ApiError {
  return new ApiError({
    status: response.status,
    code: 'INVALID_RESPONSE',
    message: 'The response does not match the API contract.',
  });
}

/** Requests `path` and returns the 2xx body parsed with `schema`. */
export async function request<TSchema extends z.ZodType>(
  path: string,
  schema: TSchema,
  init?: RequestInit,
): Promise<z.output<TSchema>> {
  const response = await send(path, init);
  if (!response.ok) throw await toApiError(response);
  const parsed = schema.safeParse(await readJson(response));
  if (!parsed.success) throw invalidResponse(response);
  return parsed.data;
}

/** Requests `path` where success carries no body (204). */
export async function requestNoContent(
  path: string,
  init?: RequestInit,
): Promise<void> {
  const response = await send(path, init);
  if (!response.ok) throw await toApiError(response);
}
