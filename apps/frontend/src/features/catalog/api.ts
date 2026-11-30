import {
  ProductsResponseSchema,
  type Product,
  type ProductType,
} from '@catalog/shared';
import { request } from '../../shared/api/http';

export interface ProductFilter {
  type?: ProductType;
  search?: string;
}

export async function fetchProducts(filter: ProductFilter): Promise<Product[]> {
  const params = new URLSearchParams();
  if (filter.type) params.set('type', filter.type);
  if (filter.search) params.set('search', filter.search);
  const query = params.toString();
  const { items } = await request(
    query ? `/products?${query}` : '/products',
    ProductsResponseSchema,
  );
  return items;
}
