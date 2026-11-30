import {
  ProductTypeSchema,
  SEARCH_MAX_LENGTH,
  type ProductQuery,
} from '@catalog/shared';

/** Reads the filters from the URL; an unknown `type` is ignored, a long search is clamped. */
export function readCatalogQuery(params: URLSearchParams): ProductQuery {
  const type = ProductTypeSchema.safeParse(params.get('type'));
  const search = params.get('search')?.trim().slice(0, SEARCH_MAX_LENGTH);
  return {
    ...(type.success && { type: type.data }),
    ...(search && { search }),
  };
}

export function toSearchParams({
  type,
  search,
}: ProductQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (type) params.set('type', type);
  if (search) params.set('search', search);
  return params;
}
