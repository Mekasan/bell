import { describe, expect, it } from 'vitest';
import { StoreNameResponseSchema, type StoreNameResponse } from './index';

describe('StoreNameResponseSchema', () => {
  it('AC-8: accepts a store name response', () => {
    const response: StoreNameResponse = { name: 'The Tech Library' };
    expect(StoreNameResponseSchema.parse(response)).toEqual(response);
  });

  it('AC-8: rejects a response without a name', () => {
    expect(StoreNameResponseSchema.safeParse({}).success).toBe(false);
  });
});
