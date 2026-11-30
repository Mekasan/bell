import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { StoreNameResponseSchema } from '@catalog/shared';
import { request, requestNoContent } from './http';
import { ApiError } from './api-error';
import {
  jsonResponse,
  lastRequest,
  stubFetch,
  type FetchMock,
} from '../test-utils/fetch-stub';

vi.mock('../config/env', () => ({
  env: { VITE_API_URL: 'http://api.test/api' },
}));

let fetchMock: FetchMock;

/** Resolves with the ApiError the promise rejects with; fails the test otherwise. */
async function captureError(promise: Promise<unknown>): Promise<ApiError> {
  const outcome = await promise.then(
    () => 'resolved',
    (error: unknown) => error,
  );
  if (outcome instanceof ApiError) return outcome;
  throw new Error(`Expected an ApiError rejection, got: ${String(outcome)}`);
}

beforeEach(() => {
  fetchMock = stubFetch();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('request', () => {
  it('AC-2: resolves with the body parsed by the given schema on a valid 2xx', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ name: 'The Tech Library' }));

    await expect(
      request('/store-name', StoreNameResponseSchema),
    ).resolves.toEqual({ name: 'The Tech Library' });
  });

  it('AC-2: requests the path relative to VITE_API_URL and forwards init', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ name: 'x' }, 201));

    await request('/store-name', StoreNameResponseSchema, { method: 'POST' });

    const { url, method } = lastRequest(fetchMock);
    expect(url.href).toBe('http://api.test/api/store-name');
    expect(method).toBe('POST');
  });

  it('AC-2: returns the schema output, not the raw body', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ value: '42' }));
    const schema = z.object({ value: z.string().transform(Number) });

    await expect(request('/number', schema)).resolves.toEqual({ value: 42 });
  });

  it('AC-2: rejects with INVALID_RESPONSE when a 2xx body fails the schema', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ title: 'wrong shape' }));

    const error = await captureError(
      request('/store-name', StoreNameResponseSchema),
    );

    expect(error.code).toBe('INVALID_RESPONSE');
  });

  it('AC-2: rejects with INVALID_RESPONSE when a 2xx body is not JSON', async () => {
    fetchMock.mockResolvedValue(
      new Response('<html>oops</html>', { status: 200 }),
    );

    const error = await captureError(
      request('/store-name', StoreNameResponseSchema),
    );

    expect(error.code).toBe('INVALID_RESPONSE');
  });

  it('AC-2: rejects with the status, code, message and details of an ApiError body', async () => {
    const details = [{ path: 'type', message: 'Unknown product type' }];
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          statusCode: 400,
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details,
        },
        400,
      ),
    );

    const error = await captureError(
      request('/products?type=Toys', StoreNameResponseSchema),
    );

    expect(error).toBeInstanceOf(Error);
    expect(error.status).toBe(400);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.message).toBe('Validation failed');
    expect(error.details).toEqual(details);
  });

  it('AC-2: maps a 404 ApiError body to its domain code', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          statusCode: 404,
          code: 'PRODUCT_NOT_FOUND',
          message: 'Product 99 not found',
        },
        404,
      ),
    );

    const error = await captureError(
      request('/wishlist', StoreNameResponseSchema),
    );

    expect(error.status).toBe(404);
    expect(error.code).toBe('PRODUCT_NOT_FOUND');
    expect(error.message).toBe('Product 99 not found');
  });

  it('AC-2: rejects with INTERNAL_ERROR and the response status for a non-JSON error body', async () => {
    fetchMock.mockResolvedValue(
      new Response('<html>Bad Gateway</html>', {
        status: 502,
        headers: { 'Content-Type': 'text/html' },
      }),
    );

    const error = await captureError(
      request('/store-name', StoreNameResponseSchema),
    );

    expect(error.code).toBe('INTERNAL_ERROR');
    expect(error.status).toBe(502);
  });

  it('AC-2: rejects with INTERNAL_ERROR and the response status for a JSON error body that is not an ApiError', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'teapot' }, 418));

    const error = await captureError(
      request('/store-name', StoreNameResponseSchema),
    );

    expect(error.code).toBe('INTERNAL_ERROR');
    expect(error.status).toBe(418);
  });

  it('AC-2: rejects with NETWORK_ERROR when fetch itself fails', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const error = await captureError(
      request('/store-name', StoreNameResponseSchema),
    );

    expect(error.code).toBe('NETWORK_ERROR');
  });
});

describe('requestNoContent', () => {
  it('AC-2: resolves with undefined on 204', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(
      requestNoContent('/wishlist/1', { method: 'DELETE' }),
    ).resolves.toBeUndefined();

    const { url, method } = lastRequest(fetchMock);
    expect(url.href).toBe('http://api.test/api/wishlist/1');
    expect(method).toBe('DELETE');
  });

  it('AC-2: rejects with the ApiError body on a non-2xx', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          statusCode: 404,
          code: 'NOT_IN_WISHLIST',
          message: 'Product 1 is not in the wishlist',
        },
        404,
      ),
    );

    const error = await captureError(
      requestNoContent('/wishlist/1', { method: 'DELETE' }),
    );

    expect(error.status).toBe(404);
    expect(error.code).toBe('NOT_IN_WISHLIST');
  });

  it('AC-2: rejects with NETWORK_ERROR when fetch itself fails', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const error = await captureError(
      requestNoContent('/wishlist/1', { method: 'DELETE' }),
    );

    expect(error.code).toBe('NETWORK_ERROR');
  });
});

describe('abort signal', () => {
  it('AC-22: request forwards the caller signal to fetch, so aborting it aborts the request', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ name: 'x' }));
    const controller = new AbortController();

    await request('/store-name', StoreNameResponseSchema, {
      signal: controller.signal,
    });

    const { signal } = lastRequest(fetchMock);
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);
    controller.abort();
    expect(signal?.aborted).toBe(true);
  });

  it('AC-22: requestNoContent forwards the caller signal to fetch, so aborting it aborts the request', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const controller = new AbortController();

    await requestNoContent('/wishlist/1', {
      method: 'DELETE',
      signal: controller.signal,
    });

    const { signal, method } = lastRequest(fetchMock);
    expect(method).toBe('DELETE');
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);
    controller.abort();
    expect(signal?.aborted).toBe(true);
  });
});
