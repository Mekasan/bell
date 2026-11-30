import type { Product } from '@catalog/shared';
import { ProductGrid, WishlistToggleButton } from '../../shared/ui';
import { useWishlistIds, useWishlistToggle } from './use-wishlist';

interface WishlistProductGridProps {
  products: Product[];
  /** Called when the user takes a product out of the wishlist. */
  onRemove?: () => void;
}

/** A product grid whose cards carry a wishlist toggle. */
export function WishlistProductGrid({
  products,
  onRemove,
}: WishlistProductGridProps) {
  const ids = useWishlistIds();
  const toggle = useWishlistToggle();

  return (
    <ProductGrid
      products={products}
      renderAction={(product) => (
        <WishlistToggleButton
          productName={product.name}
          inWishlist={ids.has(product.id)}
          onToggle={() => {
            if (ids.has(product.id)) onRemove?.();
            toggle(product);
          }}
        />
      )}
    />
  );
}
