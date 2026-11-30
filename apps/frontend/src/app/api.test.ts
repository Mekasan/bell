import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchStoreName } from './api';
import {
  jsonResponse,
  lastRequest,
  stubFetch,
  type FetchMock,
} from '../shared/test-utils/fetch-stub';

vi.mock('../shared/config/env', () => ({
  env: { VITE_API_URL: 'http://api.test/api' },
}));

let fetchMock: FetchMock;

beforeEach(() => {
  fetchMock = stubFetch();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchStoreName', () => {
  it('AC-4: GETs /store-name and resolves with the name', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ name: 'The Tech Library' }));

    await expect(fetchStoreName()).resolves.toBe('The Tech Library');

    const { url, method } = lastRequest(fetchMock);
    expect(url.href).toBe('http://api.test/api/store-name');
    expect(method).toBe('GET');
  });

  it('AC-4: rejects when the response does not match the contract', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ title: 'nope' }));

    await expect(fetchStoreName()).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
  });

  it('AC-22: forwards the abort signal it receives to the request', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ name: 'The Tech Library' }));
    const controller = new AbortController();

    await fetchStoreName(controller.signal);

    const { signal } = lastRequest(fetchMock);
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);
    controller.abort();
    expect(signal?.aborted).toBe(true);
  });
});
