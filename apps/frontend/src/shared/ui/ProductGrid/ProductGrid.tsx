import type { ReactNode } from 'react';
import type { Product } from '@catalog/shared';
import Grid from '@mui/material/Grid';
import { ProductCard } from '../ProductCard';

export const GRID_ITEM_SIZE = { xs: 12, sm: 6, md: 4, lg: 3 } as const;
export const GRID_SPACING = 3;

export interface ProductGridProps {
  products: Product[];
  renderAction?: (product: Product) => ReactNode;
}

export function ProductGrid({ products, renderAction }: ProductGridProps) {
  return (
    <Grid
      container
      component="ul"
      spacing={GRID_SPACING}
      sx={{ listStyle: 'none', m: 0, p: 0 }}
    >
      {products.map((product) => (
        <Grid key={product.id} component="li" size={GRID_ITEM_SIZE}>
          <ProductCard product={product} action={renderAction?.(product)} />
        </Grid>
      ))}
    </Grid>
  );
}
