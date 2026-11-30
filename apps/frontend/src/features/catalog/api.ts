import {
  ProductsResponseSchema,
  type Product,
  type ProductQuery,
} from '@catalog/shared';
import { request } from '../../shared/api/http';

export async function fetchProducts(
  query: ProductQuery,
  signal?: AbortSignal,
): Promise<Product[]> {
  const params = new URLSearchParams();
  if (query.type) params.set('type', query.type);
  if (query.search) params.set('search', query.search);
  const queryString = params.toString();
  const { items } = await request(
    queryString ? `/products?${queryString}` : '/products',
    ProductsResponseSchema,
    { signal },
  );
  return items;
}
