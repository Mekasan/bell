import { describe, expect, it } from 'vitest';
import {
  ProductListSchema,
  ProductSchema,
  ProductTypeSchema,
  type Product,
  type ProductType,
} from './index';

const validProduct: Product = {
  id: 1,
  name: 'Wireless Headphones',
  type: 'Electronics',
  price: 79.99,
  image: 'https://example.com/headphones.jpg',
};

function issuePaths(input: unknown): PropertyKey[][] {
  const result = ProductSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.path);
}

describe('ProductTypeSchema', () => {
  it.each<ProductType>(['Electronics', 'Books', 'Clothing'])(
    'AC-1: accepts the product type %s',
    (type) => {
      expect(ProductTypeSchema.parse(type)).toBe(type);
    },
  );

  it.each(['books', 'ELECTRONICS', 'clothing', 'Toys', '', ' Books'])(
    'AC-1: rejects the value "%s"',
    (value) => {
      expect(ProductTypeSchema.safeParse(value).success).toBe(false);
    },
  );

  it('AC-1: rejects a non-string value', () => {
    expect(ProductTypeSchema.safeParse(1).success).toBe(false);
  });
});

describe('ProductSchema', () => {
  it('AC-2: accepts a valid product unchanged', () => {
    expect(ProductSchema.parse(validProduct)).toEqual(validProduct);
  });

  it('AC-2: accepts a price of zero', () => {
    expect(ProductSchema.safeParse({ ...validProduct, price: 0 }).success).toBe(
      true,
    );
  });

  it.each([0, -1])('AC-2: rejects the non-positive id %d', (id) => {
    expect(issuePaths({ ...validProduct, id })).toEqual([['id']]);
  });

  it('AC-2: rejects a non-integer id', () => {
    expect(issuePaths({ ...validProduct, id: 1.5 })).toEqual([['id']]);
  });

  it('AC-2: rejects an empty name', () => {
    expect(issuePaths({ ...validProduct, name: '' })).toEqual([['name']]);
  });

  it('AC-2: rejects a negative price', () => {
    expect(issuePaths({ ...validProduct, price: -0.01 })).toEqual([['price']]);
  });

  it.each(['not-a-url', '', 'example.com/image.jpg'])(
    'AC-2: rejects the invalid image URL "%s"',
    (image) => {
      expect(issuePaths({ ...validProduct, image })).toEqual([['image']]);
    },
  );

  it.each([
    'javascript:alert(1)',
    'ftp://example.com/a.jpg',
    'data:image/png;base64,iVBORw0KGgo=',
    'file:///etc/passwd',
  ])('AC-2: rejects the non-http(s) image URL "%s"', (image) => {
    expect(issuePaths({ ...validProduct, image })).toEqual([['image']]);
  });

  it.each(['http://example.com/a.jpg', 'https://example.com/a.jpg'])(
    'AC-2: accepts the http(s) image URL "%s"',
    (image) => {
      const product = { ...validProduct, image };
      expect(ProductSchema.parse(product)).toEqual(product);
    },
  );

  it('AC-2: accepts the upper-case scheme image URL "HTTPS://example.com/a.jpg"', () => {
    const product = { ...validProduct, image: 'HTTPS://example.com/a.jpg' };
    expect(ProductSchema.parse(product)).toEqual(product);
  });

  it.each([
    'git+https://example.com/a.jpg',
    'xhttp://example.com/a.jpg',
    'https2://example.com/a.jpg',
    'httpx://example.com/a.jpg',
  ])(
    'AC-2: rejects the image URL "%s" whose scheme only contains http(s)',
    (image) => {
      const result = ProductSchema.safeParse({ ...validProduct, image });
      expect(result.error?.issues).toEqual([
        expect.objectContaining({
          path: ['image'],
          message: 'Must be an http or https URL',
        }),
      ]);
    },
  );

  it('AC-2: rejects the protocol-relative image URL "//example.com/a.jpg"', () => {
    expect(
      issuePaths({ ...validProduct, image: '//example.com/a.jpg' }),
    ).toEqual([['image']]);
  });

  it('AC-2: rejects an unknown product type', () => {
    expect(issuePaths({ ...validProduct, type: 'books' })).toEqual([['type']]);
  });
});

describe('ProductListSchema', () => {
  it('AC-2: accepts a list of valid products', () => {
    const list = [validProduct, { ...validProduct, id: 2, type: 'Books' }];
    expect(ProductListSchema.parse(list)).toEqual(list);
  });

  it('AC-2: rejects a list containing an invalid product', () => {
    const result = ProductListSchema.safeParse([
      validProduct,
      { ...validProduct, id: 0 },
    ]);
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([
      [1, 'id'],
    ]);
  });
});
