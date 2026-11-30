import type { Product } from '@catalog/shared';
import { ProductGrid, WishlistToggleButton } from '../../shared/ui';
import { useWishlistIds, useWishlistToggle } from './use-wishlist';

interface WishlistProductGridProps {
  products: Product[];
}

/** A product grid whose cards carry a wishlist toggle. */
export function WishlistProductGrid({ products }: WishlistProductGridProps) {
  const ids = useWishlistIds();
  const toggle = useWishlistToggle();

  return (
    <ProductGrid
      products={products}
      renderAction={(product) => (
        <WishlistToggleButton
          productName={product.name}
          inWishlist={ids.has(product.id)}
          onToggle={() => toggle(product)}
        />
      )}
    />
  );
}
