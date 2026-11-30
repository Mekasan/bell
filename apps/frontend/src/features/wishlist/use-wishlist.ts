import { useCallback, useMemo } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import type { Product } from '@catalog/shared';
import { ApiError, getUserMessage } from '../../shared/api/api-error';
import { useNotify } from '../../shared/notifications';
import { addToWishlist, fetchWishlist, removeFromWishlist } from './api';

const WISHLIST_KEY = ['wishlist'] as const;

interface ToggleVariables {
  product: Product;
  add: boolean;
}

interface ToggleContext {
  /** Where the product was before an optimistic removal. */
  index: number;
}

export function useWishlist(): UseQueryResult<Product[]> {
  return useQuery({
    queryKey: WISHLIST_KEY,
    queryFn: ({ signal }) => fetchWishlist(signal),
  });
}

export function useWishlistIds(): Set<number> {
  const { data } = useWishlist();
  return useMemo(() => new Set((data ?? []).map((item) => item.id)), [data]);
}

/** The server already holds the state the user asked for, so the failure is harmless. */
function isDesiredStateAlreadyReached(error: unknown, add: boolean): boolean {
  if (!(error instanceof ApiError)) return false;
  return add
    ? error.code === 'ALREADY_IN_WISHLIST'
    : error.code === 'NOT_IN_WISHLIST';
}

/** Returns `toggle(product)`: adds or removes it, updating the cache optimistically. */
export function useWishlistToggle(): (product: Product) => void {
  const queryClient = useQueryClient();
  const notify = useNotify();

  const { mutate } = useMutation<
    unknown,
    unknown,
    ToggleVariables,
    ToggleContext
  >({
    mutationKey: WISHLIST_KEY,
    // One request at a time: the server sees the toggles in the order the user made them.
    scope: { id: 'wishlist' },
    mutationFn: ({ product, add }) =>
      add ? addToWishlist(product.id) : removeFromWishlist(product.id),
    onMutate: async ({ product, add }) => {
      await queryClient.cancelQueries({ queryKey: WISHLIST_KEY });
      const items = queryClient.getQueryData<Product[]>(WISHLIST_KEY) ?? [];
      const index = items.findIndex(({ id }) => id === product.id);
      queryClient.setQueryData<Product[]>(
        WISHLIST_KEY,
        add ? [...items, product] : items.filter(({ id }) => id !== product.id),
      );
      return { index };
    },
    onError: (error, { product, add }, context) => {
      if (isDesiredStateAlreadyReached(error, add)) return;
      // Undo only this product: a snapshot would also undo other, successful toggles.
      queryClient.setQueryData<Product[]>(WISHLIST_KEY, (items = []) => {
        const others = items.filter(({ id }) => id !== product.id);
        if (add) return others;
        const index = Math.min(context?.index ?? others.length, others.length);
        return [...others.slice(0, index), product, ...others.slice(index)];
      });
      notify({ message: getUserMessage(error), severity: 'error' });
    },
    onSettled: () => {
      // This mutation still counts as running here: refetch only for the last one,
      // so an in-flight response cannot overwrite a newer optimistic update.
      if (queryClient.isMutating({ mutationKey: WISHLIST_KEY }) === 1) {
        void queryClient.invalidateQueries({ queryKey: WISHLIST_KEY });
      }
    },
  });

  return useCallback(
    (product: Product) => {
      const items = queryClient.getQueryData<Product[]>(WISHLIST_KEY) ?? [];
      const inWishlist = items.some(({ id }) => id === product.id);
      mutate({ product, add: !inWishlist });
    },
    [mutate, queryClient],
  );
}
