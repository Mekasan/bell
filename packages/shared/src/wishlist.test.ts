import { describe, expect, it } from 'vitest';
import {
  AddToWishlistSchema,
  ProductIdParamSchema,
  WishlistItemResponseSchema,
  WishlistResponseSchema,
  type Product,
} from './index';

const product: Product = {
  id: 3,
  name: 'Denim Jacket',
  type: 'Clothing',
  price: 59.5,
  image: 'https://example.com/jacket.jpg',
};

describe('ProductIdParamSchema', () => {
  it('AC-4: coerces the string "5" to the number 5', () => {
    expect(ProductIdParamSchema.parse('5')).toBe(5);
  });

  it.each(['abc', '0', '-1', '1.5', ''])(
    'AC-4: rejects the path parameter %j',
    (value) => {
      expect(ProductIdParamSchema.safeParse(value).success).toBe(false);
    },
  );

  it('AC-4: coerces the multi-digit string "123" to the number 123', () => {
    expect(ProductIdParamSchema.parse('123')).toBe(123);
  });

  it.each(['0x10', '1e3', ' 5 ', '+5', '05'])(
    'AC-4: rejects the non-canonical path parameter %j',
    (value) => {
      expect(ProductIdParamSchema.safeParse(value).success).toBe(false);
    },
  );

  it.each(['9007199254740992', '99999999999999999999'])(
    'AC-4: rejects the path parameter %j above Number.MAX_SAFE_INTEGER',
    (value) => {
      expect(ProductIdParamSchema.safeParse(value).success).toBe(false);
    },
  );

  it('AC-4: coerces "9007199254740991" to Number.MAX_SAFE_INTEGER', () => {
    expect(ProductIdParamSchema.parse('9007199254740991')).toBe(
      Number.MAX_SAFE_INTEGER,
    );
  });

  it('AC-4: rejects the path parameter "5" followed by a newline', () => {
    expect(ProductIdParamSchema.safeParse('5\n').success).toBe(false);
  });
});

describe('AddToWishlistSchema', () => {
  it('AC-5: accepts { productId: 1 }', () => {
    expect(AddToWishlistSchema.parse({ productId: 1 })).toEqual({
      productId: 1,
    });
  });

  it('AC-5: rejects extra keys', () => {
    expect(
      AddToWishlistSchema.safeParse({ productId: 1, quantity: 2 }).success,
    ).toBe(false);
  });

  it('AC-5: rejects a missing productId', () => {
    const result = AddToWishlistSchema.safeParse({});
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([
      ['productId'],
    ]);
  });

  it('AC-5: rejects a string productId', () => {
    expect(AddToWishlistSchema.safeParse({ productId: '1' }).success).toBe(
      false,
    );
  });

  it('AC-5: rejects a non-integer productId', () => {
    expect(AddToWishlistSchema.safeParse({ productId: 1.5 }).success).toBe(
      false,
    );
  });

  it.each([
    ['a string', '{"productId":1}'],
    ['an array', [{ productId: 1 }]],
    ['null', null],
    ['a number', 1],
  ])('AC-5: reports %s as "Must be a JSON object"', (_label, input) => {
    const result = AddToWishlistSchema.safeParse(input);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({ path: [], message: 'Must be a JSON object' }),
    ]);
  });

  it('AC-5: reports an extra key as "Unknown field"', () => {
    const result = AddToWishlistSchema.safeParse({ productId: 1, quantity: 2 });
    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        code: 'unrecognized_keys',
        keys: ['quantity'],
        message: 'Unknown field',
      }),
    ]);
  });

  it.each([0, -1])('AC-5: rejects the non-positive productId %d', (id) => {
    expect(AddToWishlistSchema.safeParse({ productId: id }).success).toBe(
      false,
    );
  });
});

describe('WishlistResponseSchema', () => {
  it('accepts an items envelope of products, including an empty one', () => {
    expect(WishlistResponseSchema.parse({ items: [product] })).toEqual({
      items: [product],
    });
    expect(WishlistResponseSchema.parse({ items: [] })).toEqual({ items: [] });
  });
});

describe('WishlistItemResponseSchema', () => {
  it('accepts a single product under item', () => {
    expect(WishlistItemResponseSchema.parse({ item: product })).toEqual({
      item: product,
    });
  });

  it('rejects a missing item', () => {
    expect(WishlistItemResponseSchema.safeParse({}).success).toBe(false);
  });
});
