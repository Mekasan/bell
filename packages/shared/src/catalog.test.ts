import { describe, expect, it } from 'vitest';
import {
  SEARCH_MAX_LENGTH,
  ProductQuerySchema,
  ProductsResponseSchema,
  type Product,
  type ProductQuery,
} from './index';

const product: Product = {
  id: 2,
  name: 'JavaScript: The Good Parts',
  type: 'Books',
  price: 29.99,
  image: 'https://example.com/book.jpg',
};

function issuePaths(input: unknown): PropertyKey[][] {
  const result = ProductQuerySchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.path);
}

describe('ProductQuerySchema', () => {
  it('AC-3: accepts an empty query with both fields undefined', () => {
    const query: ProductQuery = ProductQuerySchema.parse({});
    expect(query.type).toBeUndefined();
    expect(query.search).toBeUndefined();
  });

  it('AC-3: accepts a type without a search', () => {
    const query = ProductQuerySchema.parse({ type: 'Books' });
    expect(query.type).toBe('Books');
    expect(query.search).toBeUndefined();
  });

  it('AC-3: accepts a search without a type', () => {
    const query = ProductQuerySchema.parse({ search: 'phone' });
    expect(query.type).toBeUndefined();
    expect(query.search).toBe('phone');
  });

  it('AC-3: accepts both a type and a search', () => {
    expect(
      ProductQuerySchema.parse({ type: 'Electronics', search: 'phone' }),
    ).toEqual({ type: 'Electronics', search: 'phone' });
  });

  it('AC-3: trims the search', () => {
    expect(ProductQuerySchema.parse({ search: '  Good Parts \t' }).search).toBe(
      'Good Parts',
    );
  });

  it.each(['   ', '\t\n ', ''])(
    'AC-3: turns the blank search %j into undefined',
    (search) => {
      const result = ProductQuerySchema.safeParse({ search });
      expect(result.success).toBe(true);
      expect(result.data?.search).toBeUndefined();
    },
  );

  it('AC-3: accepts a search of exactly 100 characters', () => {
    const search = 'a'.repeat(100);
    expect(ProductQuerySchema.parse({ search }).search).toBe(search);
  });

  it('AC-3: rejects a search over 100 characters', () => {
    expect(issuePaths({ search: 'a'.repeat(101) })).toEqual([['search']]);
  });

  it.each(['Toys', 'books'])('AC-3: rejects the unknown type %j', (type) => {
    expect(issuePaths({ type })).toEqual([['type']]);
  });

  it.each(['', '   ', ' \t\n'])(
    'AC-3: treats the blank type %j as no filter',
    (type) => {
      const result = ProductQuerySchema.safeParse({ type });
      expect(result.success).toBe(true);
      expect(result.data?.type).toBeUndefined();
      expect(result.data?.search).toBeUndefined();
    },
  );

  it('AC-3: keeps the search when the type is empty', () => {
    const query = ProductQuerySchema.parse({ type: '', search: ' phone ' });
    expect(query.type).toBeUndefined();
    expect(query.search).toBe('phone');
  });

  it('AC-3: accepts a 100-character search surrounded by spaces and returns it trimmed', () => {
    const search = 'a'.repeat(100);
    const query = ProductQuerySchema.parse({ search: `   ${search} \t ` });
    expect(query.search).toBe(search);
    expect(query.search).toHaveLength(100);
  });

  it('AC-3: rejects a search of 101 characters after trimming', () => {
    expect(issuePaths({ search: `  ${'a'.repeat(101)}  ` })).toEqual([
      ['search'],
    ]);
  });
});

describe('SEARCH_MAX_LENGTH', () => {
  it('AC-19: is 100', () => {
    expect(SEARCH_MAX_LENGTH).toBe(100);
  });

  it('AC-19: is the limit ProductQuerySchema enforces on search', () => {
    expect(
      ProductQuerySchema.parse({ search: 'a'.repeat(SEARCH_MAX_LENGTH) })
        .search,
    ).toHaveLength(SEARCH_MAX_LENGTH);
    expect(
      ProductQuerySchema.safeParse({
        search: 'a'.repeat(SEARCH_MAX_LENGTH + 1),
      }).success,
    ).toBe(false);
  });
});

describe('ProductsResponseSchema', () => {
  it('accepts an items envelope of products', () => {
    expect(ProductsResponseSchema.parse({ items: [product] })).toEqual({
      items: [product],
    });
  });

  it('rejects a bare array without the items envelope', () => {
    expect(ProductsResponseSchema.safeParse([product]).success).toBe(false);
  });
});
