import {
  WishlistItemResponseSchema,
  WishlistResponseSchema,
  type Product,
} from '@catalog/shared';
import { request, requestNoContent } from '../../shared/api/http';

export async function fetchWishlist(signal?: AbortSignal): Promise<Product[]> {
  const { items } = await request('/wishlist', WishlistResponseSchema, {
    signal,
  });
  return items;
}

export async function addToWishlist(productId: number): Promise<Product> {
  const { item } = await request('/wishlist', WishlistItemResponseSchema, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productId }),
  });
  return item;
}

export async function removeFromWishlist(productId: number): Promise<void> {
  await requestNoContent(`/wishlist/${productId}`, { method: 'DELETE' });
}
