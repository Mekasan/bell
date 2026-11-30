import { vi, type Mock } from 'vitest';

export type FetchMock = Mock<typeof fetch>;

/** Replaces the global `fetch` with a typed mock; undo with `vi.unstubAllGlobals()`. */
export function stubFetch(): FetchMock {
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export interface RecordedRequest {
  url: URL;
  method: string;
  headers: Headers;
  body: unknown;
}

/** The last request made through the mock, normalised (string, URL or Request input). */
export function lastRequest(fetchMock: FetchMock): RecordedRequest {
  const call = fetchMock.mock.lastCall;
  if (!call) throw new Error('fetch was not called');
  const [input, init] = call;
  const url = new URL(input instanceof Request ? input.url : String(input));
  const method = (
    init?.method ?? (input instanceof Request ? input.method : 'GET')
  ).toUpperCase();
  const headers = new Headers(init?.headers);
  const rawBody = init?.body;
  const body = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody;
  return { url, method, headers, body };
}
