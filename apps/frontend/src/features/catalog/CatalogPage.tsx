import { useCallback } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { Product, ProductType } from '@catalog/shared';
import { getUserMessage } from '../../shared/api/api-error';
import { useDocumentTitle } from '../../shared/hooks/use-document-title';
import { EmptyState, ErrorState, LoadingGrid } from '../../shared/ui';
import { WishlistProductGrid } from '../wishlist/WishlistProductGrid';
import { fetchProducts } from './api';
import {
  readCatalogQuery,
  toSearchParams,
  type CatalogQuery,
} from './catalog-query';
import { ProductTypeFilter } from './ProductTypeFilter';
import { SearchField } from './SearchField';

function countLabel(count: number): string {
  return `${count} ${count === 1 ? 'product' : 'products'}`;
}

interface CatalogResultsProps {
  products: Product[] | undefined;
  error: unknown;
  isError: boolean;
  isPending: boolean;
  onRetry: () => void;
  onClear: () => void;
}

function CatalogResults({
  products,
  error,
  isError,
  isPending,
  onRetry,
  onClear,
}: CatalogResultsProps) {
  if (isError)
    return <ErrorState message={getUserMessage(error)} onRetry={onRetry} />;
  if (isPending || !products) return <LoadingGrid label="Loading products" />;
  if (products.length === 0) {
    return (
      <EmptyState
        title="No products found"
        description="Try a different search or filter."
        action={
          <Button variant="outlined" onClick={onClear}>
            Clear filters
          </Button>
        }
      />
    );
  }
  return <WishlistProductGrid products={products} />;
}

export function CatalogPage() {
  useDocumentTitle('Products');
  const [searchParams, setSearchParams] = useSearchParams();
  const query = readCatalogQuery(searchParams);

  const update = useCallback(
    (change: CatalogQuery, options?: { replace: boolean }) =>
      setSearchParams(
        (current) =>
          toSearchParams({ ...readCatalogQuery(current), ...change }),
        options,
      ),
    [setSearchParams],
  );
  const changeType = (type: ProductType | undefined) => update({ type });
  const changeSearch = useCallback(
    (search: string) => update({ search }, { replace: true }),
    [update],
  );

  const { data, error, isError, isPending, refetch } = useQuery({
    queryKey: ['products', { type: query.type, search: query.search }],
    queryFn: () => fetchProducts(query),
    placeholderData: keepPreviousData,
  });

  return (
    <Stack spacing={3}>
      <Typography variant="h4" component="h1">
        Products
      </Typography>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between' }}
      >
        <ProductTypeFilter value={query.type} onChange={changeType} />
        <SearchField value={query.search ?? ''} onChange={changeSearch} />
      </Stack>
      <Typography aria-live="polite" color="text.secondary">
        {data ? countLabel(data.length) : null}
      </Typography>
      <CatalogResults
        products={data}
        error={error}
        isError={isError}
        isPending={isPending}
        onRetry={() => void refetch()}
        onClear={() => setSearchParams({})}
      />
    </Stack>
  );
}
