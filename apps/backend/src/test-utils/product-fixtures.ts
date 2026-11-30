import type { Product } from '@catalog/shared';

/** Small catalog for unit tests. Ids are deliberately not in numeric order. */
export const fixtureProducts: Product[] = [
  {
    id: 3,
    name: 'Clean Code',
    type: 'Books',
    price: 34.99,
    image: 'https://example.com/clean-code.jpg',
  },
  {
    id: 1,
    name: 'USB-C Hub',
    type: 'Electronics',
    price: 49.99,
    image: 'https://example.com/hub.jpg',
  },
  {
    id: 7,
    name: 'Code Complete',
    type: 'Books',
    price: 39.5,
    image: 'https://example.com/code-complete.jpg',
  },
  {
    id: 2,
    name: 'Barcode Scanner',
    type: 'Electronics',
    price: 89,
    image: 'http://example.com/scanner.jpg',
  },
  {
    id: 5,
    name: 'Denim Jacket',
    type: 'Clothing',
    price: 59.99,
    image: 'https://example.com/jacket.jpg',
  },
];

export function idsOf(products: readonly Product[]): number[] {
  return products.map((product) => product.id);
}
