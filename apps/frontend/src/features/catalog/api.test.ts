import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchProducts } from './api';
import { products } from '../../shared/test-utils/fixtures';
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

describe('fetchProducts', () => {
  it('AC-6: GETs /products without query parameters when no filter is set', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ items: products }));

    await expect(fetchProducts({})).resolves.toEqual(products);

    const { url, method } = lastRequest(fetchMock);
    expect(method).toBe('GET');
    expect(url.origin + url.pathname).toBe('http://api.test/api/products');
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  it('AC-6: sends type and search as query parameters', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ items: [] }));

    await fetchProducts({ type: 'Books', search: 'good parts & more' });

    const { url } = lastRequest(fetchMock);
    expect(url.origin + url.pathname).toBe('http://api.test/api/products');
    expect(url.searchParams.get('type')).toBe('Books');
    expect(url.searchParams.get('search')).toBe('good parts & more');
  });

  it('AC-6: omits an undefined type while sending the search', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ items: [] }));

    await fetchProducts({ search: 'desk' });

    const { url } = lastRequest(fetchMock);
    expect(url.searchParams.has('type')).toBe(false);
    expect(url.searchParams.get('search')).toBe('desk');
  });

  it('AC-6: rejects when an item does not match the Product contract', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ items: [{ id: 1, name: 'No price' }] }),
    );

    await expect(fetchProducts({})).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
  });

  it('AC-22: forwards the abort signal it receives to the request', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ items: [] }));
    const controller = new AbortController();

    await fetchProducts({ type: 'Books' }, controller.signal);

    const { signal } = lastRequest(fetchMock);
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);
    controller.abort();
    expect(signal?.aborted).toBe(true);
  });
});
