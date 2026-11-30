import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  AddToWishlistSchema,
  ProductIdParamSchema,
  ProductQuerySchema,
  ProductSchema,
  ProductTypeSchema,
  type Product,
} from './index';

const TYPE_MESSAGE = 'Must be one of: Electronics, Books, Clothing';
const SEARCH_MESSAGE = 'Must be at most 100 characters';
const ID_MESSAGE = 'Must be a positive integer';
const IMAGE_MESSAGE = 'Must be an http or https URL';
const REQUIRED_MESSAGE = 'Required';
const UNKNOWN_FIELD_MESSAGE = 'Unknown field';

interface Issue {
  path: PropertyKey[];
  message: string;
}

function issuesOf(schema: z.ZodType, input: unknown): Issue[] {
  const result = schema.safeParse(input);
  return result.success
    ? []
    : result.error.issues.map(({ path, message }) => ({ path, message }));
}

const validProduct: Product = {
  id: 1,
  name: 'Wireless Headphones',
  type: 'Electronics',
  price: 79.99,
  image: 'https://example.com/headphones.jpg',
};

describe('validation messages (task 1)', () => {
  describe('unknown product type', () => {
    it.each(['Toys', 'books', 'ELECTRONICS', ' Books'])(
      'AC-11: ProductTypeSchema rejects %j with the list of types',
      (value) => {
        expect(issuesOf(ProductTypeSchema, value)).toEqual([
          { path: [], message: TYPE_MESSAGE },
        ]);
      },
    );

    it.each(['Toys', 'books'])(
      'AC-11: ProductQuerySchema rejects the type %j with the list of types',
      (type) => {
        expect(issuesOf(ProductQuerySchema, { type })).toEqual([
          { path: ['type'], message: TYPE_MESSAGE },
        ]);
      },
    );
  });

  describe('search too long', () => {
    it('AC-11: ProductQuerySchema rejects a 101-character search with the limit', () => {
      expect(issuesOf(ProductQuerySchema, { search: 'a'.repeat(101) })).toEqual(
        [{ path: ['search'], message: SEARCH_MESSAGE }],
      );
    });
  });

  describe('invalid product id', () => {
    it.each([
      'abc',
      '0',
      '-1',
      '1.5',
      '',
      '0x10',
      '1e3',
      ' 5 ',
      '+5',
      '05',
      '5\n',
      '9007199254740992',
      '99999999999999999999',
    ])('AC-11: ProductIdParamSchema rejects the path value %j', (value) => {
      expect(issuesOf(ProductIdParamSchema, value)).toEqual([
        { path: [], message: ID_MESSAGE },
      ]);
    });

    it.each([
      ['"3"', '3'],
      ['1.5', 1.5],
      ['0', 0],
      ['-1', -1],
      ['null', null],
      ['true', true],
    ])(
      'AC-11: AddToWishlistSchema rejects productId %s',
      (_label, productId) => {
        expect(issuesOf(AddToWishlistSchema, { productId })).toEqual([
          { path: ['productId'], message: ID_MESSAGE },
        ]);
      },
    );
  });

  describe('invalid image URL', () => {
    it.each([
      'not-a-url',
      'example.com/a.jpg',
      'ftp://example.com/a.jpg',
      'javascript:alert(1)',
      'data:image/png;base64,iVBORw0KGgo=',
      '//example.com/a.jpg',
    ])('AC-11: ProductSchema rejects the image %j', (image) => {
      expect(issuesOf(ProductSchema, { ...validProduct, image })).toEqual([
        { path: ['image'], message: IMAGE_MESSAGE },
      ]);
    });
  });

  describe('missing required field', () => {
    it('AC-11: AddToWishlistSchema reports a missing productId as "Required"', () => {
      expect(issuesOf(AddToWishlistSchema, {})).toEqual([
        { path: ['productId'], message: REQUIRED_MESSAGE },
      ]);
    });

    it('AC-11: ProductSchema reports every missing field as "Required"', () => {
      const issues = issuesOf(ProductSchema, {});
      expect(issues).toHaveLength(5);
      expect(issues).toEqual(
        expect.arrayContaining(
          ['id', 'name', 'type', 'price', 'image'].map((field) => ({
            path: [field],
            message: REQUIRED_MESSAGE,
          })),
        ),
      );
    });
  });

  describe('unexpected field', () => {
    it('AC-11: AddToWishlistSchema reports an extra key as "Unknown field"', () => {
      const issues = issuesOf(AddToWishlistSchema, {
        productId: 1,
        extra: true,
      });
      expect(issues.map((issue) => issue.message)).toEqual([
        UNKNOWN_FIELD_MESSAGE,
      ]);
    });
  });

  describe('no raw zod text in client-facing messages', () => {
    const regexLike = /[\\^$]|\[.*\]|\(\?/;

    const cases: [string, z.ZodType, unknown][] = [
      ['ProductIdParamSchema "abc"', ProductIdParamSchema, 'abc'],
      ['ProductIdParamSchema "0x10"', ProductIdParamSchema, '0x10'],
      ['ProductIdParamSchema "0"', ProductIdParamSchema, '0'],
      [
        'ProductIdParamSchema above MAX_SAFE_INTEGER',
        ProductIdParamSchema,
        '9007199254740992',
      ],
      ['ProductIdParamSchema a number', ProductIdParamSchema, 5],
      ['ProductIdParamSchema undefined', ProductIdParamSchema, undefined],
      ['AddToWishlistSchema {}', AddToWishlistSchema, {}],
      [
        'AddToWishlistSchema a string id',
        AddToWishlistSchema,
        { productId: '3' },
      ],
      ['AddToWishlistSchema id 0', AddToWishlistSchema, { productId: 0 }],
      ['AddToWishlistSchema id 1.5', AddToWishlistSchema, { productId: 1.5 }],
      [
        'AddToWishlistSchema an extra key',
        AddToWishlistSchema,
        { productId: 1, extra: true },
      ],
      ['AddToWishlistSchema an array', AddToWishlistSchema, [{ productId: 1 }]],
      ['AddToWishlistSchema null', AddToWishlistSchema, null],
      ['AddToWishlistSchema undefined', AddToWishlistSchema, undefined],
      [
        'ProductQuerySchema an unknown type',
        ProductQuerySchema,
        { type: 'Toys' },
      ],
      [
        'ProductQuerySchema a repeated type',
        ProductQuerySchema,
        { type: ['Books', 'Books'] },
      ],
      [
        'ProductQuerySchema a long search',
        ProductQuerySchema,
        { search: 'a'.repeat(101) },
      ],
      [
        'ProductQuerySchema a repeated search',
        ProductQuerySchema,
        { search: ['a', 'b'] },
      ],
      ['ProductTypeSchema a number', ProductTypeSchema, 1],
      [
        'ProductSchema a non-http image',
        ProductSchema,
        { ...validProduct, image: 'ftp://example.com/a.jpg' },
      ],
      ['ProductSchema an empty object', ProductSchema, {}],
    ];

    it.each(cases)(
      'AC-11: %s produces no "Invalid input" and no regex source',
      (_label, schema, input) => {
        const issues = issuesOf(schema, input);
        expect(issues.length).toBeGreaterThan(0);
        for (const { message } of issues) {
          expect(message).not.toContain('Invalid input');
          expect(message).not.toMatch(regexLike);
        }
      },
    );
  });
});
