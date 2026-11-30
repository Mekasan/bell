import type { ErrorCode, Product } from '@catalog/shared';
import { ApiError } from '../api/api-error';

const image = (seed: string): string =>
  `https://images.example.com/${seed}.jpg`;

export const headphones: Product = {
  id: 1,
  name: 'Wireless Headphones',
  type: 'Electronics',
  price: 79.99,
  image: image('headphones'),
};

export const goodParts: Product = {
  id: 2,
  name: 'JavaScript: The Good Parts',
  type: 'Books',
  price: 29.99,
  image: image('good-parts'),
};

export const tShirt: Product = {
  id: 3,
  name: 'Cotton T-Shirt',
  type: 'Clothing',
  price: 19.99,
  image: image('t-shirt'),
};

export const standingDesk: Product = {
  id: 4,
  name: 'Standing Desk',
  type: 'Electronics',
  price: 1234.5,
  image: image('standing-desk'),
};

export const products: Product[] = [
  headphones,
  goodParts,
  tShirt,
  standingDesk,
];

export function makeProducts(count: number): Product[] {
  return Array.from({ length: count }, (_, index) => ({
    id: 100 + index,
    name: `Product ${index + 1}`,
    type: 'Books',
    price: 10 + index,
    image: image(`product-${index + 1}`),
  }));
}

type ClientErrorCode = ErrorCode | 'NETWORK_ERROR' | 'INVALID_RESPONSE';

export function makeApiError(
  status: number,
  code: ClientErrorCode,
  message = 'Raw server message that must never reach the user',
): ApiError {
  return new ApiError({ status, code, message });
}
