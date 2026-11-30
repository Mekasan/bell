import { describe, expect, it } from 'vitest';
import { ProductListSchema } from '@catalog/shared';
import products from './products.json';

describe('products.json', () => {
  it('AC-7: parses with ProductListSchema', () => {
    const result = ProductListSchema.safeParse(products);
    expect(result.error?.issues ?? []).toEqual([]);
    expect(result.success).toBe(true);
    expect(result.data?.length).toBeGreaterThan(0);
  });

  it('AC-7: has unique product ids', () => {
    const ids = ProductListSchema.parse(products).map((product) => product.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
