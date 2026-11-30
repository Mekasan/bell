import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, screen, waitFor } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import type { Product } from '@catalog/shared';
import { useWishlist, useWishlistIds, useWishlistToggle } from './use-wishlist';
import { addToWishlist, fetchWishlist, removeFromWishlist } from './api';
import {
  abortSignalIn,
  createDeferred,
  createTestQueryClient,
  createWrapper,
  flushAsyncWork,
  goodParts,
  headphones,
  makeApiError,
  pending,
  tShirt,
} from '../../shared/test-utils';

vi.mock('./api');

const GENERIC = 'Something went wrong. Please try again.';
const WISHLIST_KEY = ['wishlist'];

let queryClient: QueryClient;

beforeEach(() => {
  vi.resetAllMocks();
  queryClient = createTestQueryClient();
});

function renderWishlistHooks() {
  return renderHook(
    () => ({
      wishlist: useWishlist(),
      ids: useWishlistIds(),
      toggle: useWishlistToggle(),
    }),
    { wrapper: createWrapper(queryClient) },
  );
}

/** Renders the hooks and waits for the initial wishlist; later refetches stay in flight. */
async function renderWithWishlist(initial: Product[]) {
  vi.mocked(fetchWishlist)
    .mockResolvedValueOnce(initial)
    .mockReturnValue(pending());
  const hook = renderWishlistHooks();
  await waitFor(() =>
    expect(hook.result.current.wishlist.isSuccess).toBe(true),
  );
  return hook;
}

function cachedWishlist() {
  return queryClient.getQueryData<Product[]>(WISHLIST_KEY);
}

function wishlistMutationsRunning() {
  return queryClient.isMutating({ mutationKey: WISHLIST_KEY });
}

async function waitForMutationsToSettle() {
  await waitFor(() => expect(wishlistMutationsRunning()).toBe(0));
  await flushAsyncWork();
}

describe('useWishlist', () => {
  it('AC-12: loads the wishlist under the ["wishlist"] query key', async () => {
    vi.mocked(fetchWishlist).mockResolvedValue([headphones, goodParts]);

    const { result } = renderWishlistHooks();

    await waitFor(() =>
      expect(result.current.wishlist.data).toEqual([headphones, goodParts]),
    );
    expect(cachedWishlist()).toEqual([headphones, goodParts]);
  });

  it("AC-22: passes React Query's abort signal to fetchWishlist", async () => {
    vi.mocked(fetchWishlist).mockReturnValue(pending());
    renderWishlistHooks();
    await waitFor(() => expect(fetchWishlist).toHaveBeenCalled());

    const signal = abortSignalIn(vi.mocked(fetchWishlist).mock.lastCall);
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);

    await act(() => queryClient.cancelQueries({ queryKey: WISHLIST_KEY }));

    expect(signal?.aborted).toBe(true);
  });

  it('AC-22: a toggle aborts the wishlist request that is in flight', async () => {
    vi.mocked(addToWishlist).mockReturnValue(pending());
    const { result } = await renderWithWishlist([headphones]);
    act(() => {
      void queryClient.invalidateQueries({ queryKey: WISHLIST_KEY });
    });
    await waitFor(() => expect(fetchWishlist).toHaveBeenCalledTimes(2));
    const signal = abortSignalIn(vi.mocked(fetchWishlist).mock.lastCall);
    expect(signal?.aborted).toBe(false);

    act(() => result.current.toggle(goodParts));

    await waitFor(() => expect(signal?.aborted).toBe(true));
  });
});

describe('useWishlistIds', () => {
  it('AC-9: returns the ids of the wishlist items as a Set', async () => {
    const { result } = await renderWithWishlist([headphones, goodParts]);

    expect(result.current.ids).toEqual(new Set([headphones.id, goodParts.id]));
  });

  it('AC-9: returns an empty Set while the wishlist is loading', () => {
    vi.mocked(fetchWishlist).mockReturnValue(pending());

    const { result } = renderWishlistHooks();

    expect(result.current.ids).toEqual(new Set());
  });
});

describe('useWishlistToggle: add', () => {
  it('AC-9: updates the cache optimistically before the request resolves', async () => {
    const request = createDeferred<Product>();
    vi.mocked(addToWishlist).mockReturnValue(request.promise);
    const { result } = await renderWithWishlist([headphones]);

    act(() => result.current.toggle(goodParts));

    await waitFor(() =>
      expect(result.current.ids).toEqual(
        new Set([headphones.id, goodParts.id]),
      ),
    );
    expect(cachedWishlist()).toEqual(
      expect.arrayContaining([headphones, goodParts]),
    );
    expect(cachedWishlist()).toHaveLength(2);
    expect(vi.mocked(addToWishlist).mock.lastCall?.[0]).toBe(goodParts.id);
    expect(removeFromWishlist).not.toHaveBeenCalled();
  });

  it('AC-9: is not overwritten by a wishlist fetch that was in flight when the toggle started', async () => {
    const staleFetch = createDeferred<Product[]>();
    vi.mocked(addToWishlist).mockReturnValue(pending());
    const { result } = await renderWithWishlist([headphones]);
    vi.mocked(fetchWishlist).mockReturnValueOnce(staleFetch.promise);
    act(() => {
      void queryClient.invalidateQueries({ queryKey: WISHLIST_KEY });
    });
    await waitFor(() => expect(fetchWishlist).toHaveBeenCalledTimes(2));

    act(() => result.current.toggle(goodParts));
    await waitFor(() =>
      expect(result.current.ids).toEqual(
        new Set([headphones.id, goodParts.id]),
      ),
    );

    staleFetch.resolve([headphones]);
    await flushAsyncWork();

    expect(cachedWishlist()).toEqual(
      expect.arrayContaining([headphones, goodParts]),
    );
    expect(result.current.ids).toEqual(new Set([headphones.id, goodParts.id]));
  });

  it('AC-9: rolls back and notifies with the user message on a 500', async () => {
    vi.mocked(addToWishlist).mockRejectedValue(
      makeApiError(500, 'INTERNAL_ERROR'),
    );
    const { result } = await renderWithWishlist([headphones]);

    act(() => result.current.toggle(goodParts));

    expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC);
    await waitForMutationsToSettle();
    expect(result.current.ids).toEqual(new Set([headphones.id]));
    expect(cachedWishlist()).toEqual([headphones]);
  });

  it('AC-9: rolls back and notifies "no longer available" on a 404 PRODUCT_NOT_FOUND', async () => {
    vi.mocked(addToWishlist).mockRejectedValue(
      makeApiError(404, 'PRODUCT_NOT_FOUND'),
    );
    const { result } = await renderWithWishlist([headphones]);

    act(() => result.current.toggle(goodParts));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This product is no longer available.',
    );
    await waitForMutationsToSettle();
    expect(result.current.ids).toEqual(new Set([headphones.id]));
  });

  it('AC-9: keeps the item and does not notify on a 409 ALREADY_IN_WISHLIST', async () => {
    vi.mocked(addToWishlist).mockRejectedValue(
      makeApiError(409, 'ALREADY_IN_WISHLIST'),
    );
    const { result } = await renderWithWishlist([headphones]);

    act(() => result.current.toggle(goodParts));
    await waitFor(() => expect(addToWishlist).toHaveBeenCalled());
    await waitForMutationsToSettle();

    expect(result.current.ids).toEqual(new Set([headphones.id, goodParts.id]));
    expect(
      screen.queryByText('This product is already in your wishlist.'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(GENERIC)).not.toBeInTheDocument();
  });
});

describe('useWishlistToggle: remove', () => {
  it('AC-10: updates the cache optimistically before the request resolves', async () => {
    const request = createDeferred<undefined>();
    vi.mocked(removeFromWishlist).mockReturnValue(request.promise);
    const { result } = await renderWithWishlist([headphones, goodParts]);

    act(() => result.current.toggle(headphones));

    await waitFor(() =>
      expect(result.current.ids).toEqual(new Set([goodParts.id])),
    );
    expect(cachedWishlist()).toEqual([goodParts]);
    expect(vi.mocked(removeFromWishlist).mock.lastCall?.[0]).toBe(
      headphones.id,
    );
    expect(addToWishlist).not.toHaveBeenCalled();
  });

  it('AC-10: rolls back to the previous list and notifies on a 500', async () => {
    vi.mocked(removeFromWishlist).mockRejectedValue(
      makeApiError(500, 'INTERNAL_ERROR'),
    );
    const { result } = await renderWithWishlist([headphones, goodParts]);

    act(() => result.current.toggle(headphones));

    expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC);
    await waitForMutationsToSettle();
    expect(cachedWishlist()).toEqual([headphones, goodParts]);
  });

  it('AC-10: keeps the item removed and does not notify on a 404 NOT_IN_WISHLIST', async () => {
    vi.mocked(removeFromWishlist).mockRejectedValue(
      makeApiError(404, 'NOT_IN_WISHLIST'),
    );
    const { result } = await renderWithWishlist([headphones, goodParts]);

    act(() => result.current.toggle(headphones));
    await waitFor(() => expect(removeFromWishlist).toHaveBeenCalled());
    await waitForMutationsToSettle();

    expect(result.current.ids).toEqual(new Set([goodParts.id]));
    expect(
      screen.queryByText('This product is no longer in your wishlist.'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(GENERIC)).not.toBeInTheDocument();
  });
});

describe('useWishlistToggle: invalidation', () => {
  it('AC-11: refetches the wishlist after a single mutation settles', async () => {
    vi.mocked(addToWishlist).mockResolvedValue(goodParts);
    vi.mocked(fetchWishlist)
      .mockResolvedValueOnce([headphones])
      .mockResolvedValue([headphones, goodParts]);
    const { result } = renderWishlistHooks();
    await waitFor(() => expect(result.current.wishlist.isSuccess).toBe(true));

    act(() => result.current.toggle(goodParts));

    await waitFor(() => expect(fetchWishlist).toHaveBeenCalledTimes(2));
  });

  it('AC-11: with two overlapping toggles, refetches once, after the last one settles', async () => {
    const first = createDeferred<Product>();
    const second = createDeferred<Product>();
    vi.mocked(addToWishlist)
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    vi.mocked(fetchWishlist)
      .mockResolvedValueOnce([headphones])
      .mockResolvedValue([headphones, goodParts, tShirt]);
    const { result } = renderWishlistHooks();
    await waitFor(() => expect(result.current.wishlist.isSuccess).toBe(true));

    act(() => result.current.toggle(goodParts));
    act(() => result.current.toggle(tShirt));
    await waitFor(() =>
      expect(result.current.ids).toEqual(
        new Set([headphones.id, goodParts.id, tShirt.id]),
      ),
    );
    expect(wishlistMutationsRunning()).toBe(2);

    first.resolve(goodParts);
    await waitFor(() => expect(wishlistMutationsRunning()).toBe(1));
    await flushAsyncWork();
    expect(fetchWishlist).toHaveBeenCalledTimes(1);

    second.resolve(tShirt);
    await waitFor(() => expect(fetchWishlist).toHaveBeenCalledTimes(2));
    await waitForMutationsToSettle();
    expect(fetchWishlist).toHaveBeenCalledTimes(2);
    expect(result.current.ids).toEqual(
      new Set([headphones.id, goodParts.id, tShirt.id]),
    );
  });
});

describe('useWishlistToggle: serialisation', () => {
  it('AC-21: starts the second wishlist request only after the first settles', async () => {
    const first = createDeferred<Product>();
    vi.mocked(addToWishlist)
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce(tShirt);
    const { result } = await renderWithWishlist([headphones]);

    act(() => result.current.toggle(goodParts));
    act(() => result.current.toggle(tShirt));
    await waitFor(() => expect(addToWishlist).toHaveBeenCalledTimes(1));
    await flushAsyncWork();

    expect(addToWishlist).toHaveBeenCalledTimes(1);
    expect(vi.mocked(addToWishlist).mock.lastCall?.[0]).toBe(goodParts.id);
    // Both optimistic updates are visible while the second request waits.
    expect(result.current.ids).toEqual(
      new Set([headphones.id, goodParts.id, tShirt.id]),
    );

    first.resolve(goodParts);

    await waitFor(() => expect(addToWishlist).toHaveBeenCalledTimes(2));
    expect(vi.mocked(addToWishlist).mock.lastCall?.[0]).toBe(tShirt.id);
    await waitForMutationsToSettle();
    expect(result.current.ids).toEqual(
      new Set([headphones.id, goodParts.id, tShirt.id]),
    );
  });

  it('AC-21: sends the DELETE of a rapid add-then-remove only after the POST settles', async () => {
    const add = createDeferred<Product>();
    vi.mocked(addToWishlist).mockReturnValue(add.promise);
    vi.mocked(removeFromWishlist).mockResolvedValue(undefined);
    const { result } = await renderWithWishlist([headphones]);

    act(() => result.current.toggle(goodParts));
    await waitFor(() =>
      expect(result.current.ids).toEqual(
        new Set([headphones.id, goodParts.id]),
      ),
    );
    act(() => result.current.toggle(goodParts));
    await waitFor(() =>
      expect(result.current.ids).toEqual(new Set([headphones.id])),
    );
    await flushAsyncWork();

    expect(addToWishlist).toHaveBeenCalledTimes(1);
    expect(removeFromWishlist).not.toHaveBeenCalled();

    add.resolve(goodParts);

    await waitFor(() => expect(removeFromWishlist).toHaveBeenCalledTimes(1));
    expect(vi.mocked(removeFromWishlist).mock.lastCall?.[0]).toBe(goodParts.id);
    await waitForMutationsToSettle();
    expect(result.current.ids).toEqual(new Set([headphones.id]));
  });

  it('AC-21: rolling back a failed toggle does not undo a different, successful toggle', async () => {
    const failing = createDeferred<Product>();
    vi.mocked(addToWishlist)
      .mockReturnValueOnce(failing.promise)
      .mockResolvedValueOnce(tShirt);
    const { result } = await renderWithWishlist([headphones]);

    act(() => result.current.toggle(goodParts));
    act(() => result.current.toggle(tShirt));
    await waitFor(() =>
      expect(result.current.ids).toEqual(
        new Set([headphones.id, goodParts.id, tShirt.id]),
      ),
    );

    failing.reject(makeApiError(500, 'INTERNAL_ERROR'));

    expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC);
    await waitFor(() =>
      expect(vi.mocked(addToWishlist).mock.lastCall?.[0]).toBe(tShirt.id),
    );
    await waitForMutationsToSettle();
    // The final refetch stays in flight, so this is what the rollback left behind.
    expect(result.current.ids).toEqual(new Set([headphones.id, tShirt.id]));
    expect(cachedWishlist()).toHaveLength(2);
  });
});
