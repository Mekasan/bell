import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addToWishlist, fetchWishlist, removeFromWishlist } from './api';
import { goodParts, headphones } from '../../shared/test-utils/fixtures';
import {
  jsonResponse,
  lastRequest,
  stubFetch,
  type FetchMock,
} from '../../shared/test-utils/fetch-stub';

vi.mock('../../shared/config/env', () => ({
  env: { VITE_API_URL: 'http://api.test/api' },
}));

let fetchMock: FetchMock;

beforeEach(() => {
  fetchMock = stubFetch();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchWishlist', () => {
  it('AC-12: GETs /wishlist and resolves with the items', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ items: [headphones, goodParts] }),
    );

    await expect(fetchWishlist()).resolves.toEqual([headphones, goodParts]);

    const { url, method } = lastRequest(fetchMock);
    expect(url.href).toBe('http://api.test/api/wishlist');
    expect(method).toBe('GET');
  });

  it('AC-22: forwards the abort signal it receives to the request', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ items: [] }));
    const controller = new AbortController();

    await fetchWishlist(controller.signal);

    const { signal } = lastRequest(fetchMock);
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);
    controller.abort();
    expect(signal?.aborted).toBe(true);
  });
});

describe('addToWishlist', () => {
  it('AC-9: POSTs { productId } as JSON and resolves with the added item', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ item: goodParts }, 201));

    await expect(addToWishlist(goodParts.id)).resolves.toEqual(goodParts);

    const { url, method, headers, body } = lastRequest(fetchMock);
    expect(url.href).toBe('http://api.test/api/wishlist');
    expect(method).toBe('POST');
    expect(headers.get('content-type')).toMatch(/^application\/json/);
    expect(body).toEqual({ productId: goodParts.id });
  });

  it('AC-9: rejects with ALREADY_IN_WISHLIST on 409', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          statusCode: 409,
          code: 'ALREADY_IN_WISHLIST',
          message: 'Product 2 is already in the wishlist',
        },
        409,
      ),
    );

    await expect(addToWishlist(goodParts.id)).rejects.toMatchObject({
      status: 409,
      code: 'ALREADY_IN_WISHLIST',
    });
  });
});

describe('removeFromWishlist', () => {
  it('AC-10: DELETEs /wishlist/:productId and resolves with undefined on 204', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(removeFromWishlist(headphones.id)).resolves.toBeUndefined();

    const { url, method } = lastRequest(fetchMock);
    expect(url.href).toBe('http://api.test/api/wishlist/1');
    expect(method).toBe('DELETE');
  });

  it('AC-10: rejects with NOT_IN_WISHLIST on 404', async () => {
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

    await expect(removeFromWishlist(headphones.id)).rejects.toMatchObject({
      status: 404,
      code: 'NOT_IN_WISHLIST',
    });
  });
});
