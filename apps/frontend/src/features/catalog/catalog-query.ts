import { ProductTypeSchema, type ProductType } from '@catalog/shared';

/** Catalog filters as they live in the URL query. */
export interface CatalogQuery {
  type?: ProductType;
  search?: string;
}

/** Reads the filters from the URL; an unknown `type` is ignored. */
export function readCatalogQuery(params: URLSearchParams): CatalogQuery {
  const type = ProductTypeSchema.safeParse(params.get('type'));
  const search = params.get('search')?.trim();
  return {
    ...(type.success && { type: type.data }),
    ...(search && { search }),
  };
}

export function toSearchParams({
  type,
  search,
}: CatalogQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (type) params.set('type', type);
  if (search) params.set('search', search);
  return params;
}
