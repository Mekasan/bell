import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ApiErrorSchema,
  ErrorCode,
  ProductsResponseSchema,
} from '@catalog/shared';
import products from '../data/products.json';
import { createTestApp } from '../test-utils/create-test-app';
import { idsOf } from '../test-utils/product-fixtures';

const TYPE_MESSAGE = 'Must be one of: Electronics, Books, Clothing';

describe('GET /api/products', () => {
  let app: INestApplication;

  beforeEach(async () => {
    app = await createTestApp();
  });

  afterEach(async () => {
    await app.close();
  });

  function getProducts(query: Record<string, string> = {}) {
    return request(app.getHttpServer()).get('/api/products').query(query);
  }

  it('AC-2: returns all 10 products in data order', async () => {
    const res = await getProducts();

    expect(res.status).toBe(200);
    const body = ProductsResponseSchema.parse(res.body);
    expect(body.items).toHaveLength(10);
    expect(body.items).toEqual(products);
    expect(idsOf(body.items)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('AC-3: ?type=Books returns only the books, in data order', async () => {
    const res = await getProducts({ type: 'Books' });

    expect(res.status).toBe(200);
    const { items } = ProductsResponseSchema.parse(res.body);
    expect(idsOf(items)).toEqual([2, 5, 8]);
    expect(items.every((product) => product.type === 'Books')).toBe(true);
  });

  it('AC-3: an empty ?type= returns all products', async () => {
    const res = await getProducts({ type: '' });

    expect(res.status).toBe(200);
    expect(ProductsResponseSchema.parse(res.body).items).toEqual(products);
  });

  it.each(['Toys', 'books'])(
    'AC-3: ?type=%s is a 400 VALIDATION_ERROR on the type field',
    async (type) => {
      const res = await getProducts({ type });

      expect(res.status).toBe(400);
      expect(ApiErrorSchema.parse(res.body)).toEqual({
        statusCode: 400,
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Request validation failed',
        details: [{ path: 'type', message: TYPE_MESSAGE }],
      });
    },
  );

  it('AC-4: ?search=clean finds "Clean Code"', async () => {
    const res = await getProducts({ search: 'clean' });

    expect(res.status).toBe(200);
    const { items } = ProductsResponseSchema.parse(res.body);
    expect(items.map((product) => product.name)).toEqual(['Clean Code']);
  });

  it('AC-4: ?search="  CODE  " is trimmed and case-insensitive', async () => {
    const res = await getProducts({ search: '  CODE  ' });

    expect(res.status).toBe(200);
    const { items } = ProductsResponseSchema.parse(res.body);
    expect(items.map((product) => product.name)).toEqual(['Clean Code']);
  });

  it('AC-4: search combines with type', async () => {
    const res = await getProducts({ type: 'Clothing', search: 's' });

    expect(res.status).toBe(200);
    const { items } = ProductsResponseSchema.parse(res.body);
    expect(idsOf(items)).toEqual([3, 6]);
  });

  it('AC-4: a search that only matches another type returns nothing', async () => {
    const res = await getProducts({ type: 'Books', search: 'keyboard' });

    expect(res.status).toBe(200);
    expect(ProductsResponseSchema.parse(res.body)).toEqual({ items: [] });
  });

  it('AC-4: no match returns 200 with an empty list', async () => {
    const res = await getProducts({ search: 'zzz-no-such-product' });

    expect(res.status).toBe(200);
    expect(ProductsResponseSchema.parse(res.body)).toEqual({ items: [] });
  });

  it('AC-4: a search of exactly 100 characters is accepted', async () => {
    const res = await getProducts({ search: 'a'.repeat(100) });

    expect(res.status).toBe(200);
    expect(ProductsResponseSchema.parse(res.body)).toEqual({ items: [] });
  });

  it('AC-4: a search of 101 characters is a 400 VALIDATION_ERROR on the search field', async () => {
    const res = await getProducts({ search: 'a'.repeat(101) });

    expect(res.status).toBe(400);
    expect(ApiErrorSchema.parse(res.body)).toEqual({
      statusCode: 400,
      code: ErrorCode.VALIDATION_ERROR,
      message: 'Request validation failed',
      details: [{ path: 'search', message: 'Must be at most 100 characters' }],
    });
  });

  it('AC-3: reports both fields when type and search are invalid', async () => {
    const res = await getProducts({ type: 'Toys', search: 'a'.repeat(101) });

    expect(res.status).toBe(400);
    const body = ApiErrorSchema.parse(res.body);
    expect(body.code).toBe(ErrorCode.VALIDATION_ERROR);
    expect(body.details).toEqual(
      expect.arrayContaining([
        { path: 'type', message: TYPE_MESSAGE },
        { path: 'search', message: 'Must be at most 100 characters' },
      ]),
    );
    expect(body.details).toHaveLength(2);
  });

  it('AC-3: a repeated ?search parameter is a 400 VALIDATION_ERROR without raw zod text', async () => {
    const res = await request(app.getHttpServer()).get(
      '/api/products?search=a&search=b',
    );

    expect(res.status).toBe(400);
    const body = ApiErrorSchema.parse(res.body);
    expect(body.code).toBe(ErrorCode.VALIDATION_ERROR);
    expect(body.details?.map((detail) => detail.path)).toEqual(['search']);
    expect(JSON.stringify(body)).not.toContain('Invalid input');
  });
});
