import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ApiErrorSchema,
  ErrorCode,
  ProductSchema,
  WishlistItemResponseSchema,
  WishlistResponseSchema,
} from '@catalog/shared';
import products from '../data/products.json';
import { createTestApp } from '../test-utils/create-test-app';
import { idsOf } from '../test-utils/product-fixtures';

function productById(id: number) {
  return ProductSchema.parse(products.find((product) => product.id === id));
}

describe('/api/wishlist', () => {
  let app: INestApplication;

  beforeEach(async () => {
    app = await createTestApp();
  });

  afterEach(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const addToWishlist = (body: string | object) =>
    http()
      .post('/api/wishlist')
      .set('Content-Type', 'application/json')
      .send(body);
  const getWishlist = async () => {
    const res = await http().get('/api/wishlist');
    expect(res.status).toBe(200);
    return WishlistResponseSchema.parse(res.body);
  };

  describe('GET /api/wishlist', () => {
    it('AC-5: returns 200 with an empty list on a fresh app', async () => {
      const res = await http().get('/api/wishlist');

      expect(res.status).toBe(200);
      expect(WishlistResponseSchema.parse(res.body)).toEqual({ items: [] });
    });

    it('AC-5: returns the products in the order they were added (3 then 1)', async () => {
      expect((await addToWishlist({ productId: 3 })).status).toBe(201);
      expect((await addToWishlist({ productId: 1 })).status).toBe(201);

      const body = await getWishlist();

      expect(idsOf(body.items)).toEqual([3, 1]);
      expect(body.items).toEqual([productById(3), productById(1)]);
    });

    it('AC-5: a new app starts with an empty wishlist', async () => {
      expect((await addToWishlist({ productId: 3 })).status).toBe(201);

      const other = await createTestApp();
      try {
        const res = await request(other.getHttpServer()).get('/api/wishlist');
        expect(WishlistResponseSchema.parse(res.body)).toEqual({ items: [] });
      } finally {
        await other.close();
      }
    });
  });

  describe('POST /api/wishlist', () => {
    it('AC-6: { productId: 3 } returns 201 with product 3 as the item', async () => {
      const res = await addToWishlist({ productId: 3 });

      expect(res.status).toBe(201);
      expect(WishlistItemResponseSchema.parse(res.body)).toEqual({
        item: productById(3),
      });
      expect(idsOf((await getWishlist()).items)).toEqual([3]);
    });

    it.each([
      ['{}', {}, 'Required'],
      [
        '{ "productId": "3" }',
        { productId: '3' },
        'Must be a positive integer',
      ],
      [
        '{ "productId": 1.5 }',
        { productId: 1.5 },
        'Must be a positive integer',
      ],
      ['{ "productId": 0 }', { productId: 0 }, 'Must be a positive integer'],
      ['{ "productId": -1 }', { productId: -1 }, 'Must be a positive integer'],
      [
        '{ "productId": null }',
        { productId: null },
        'Must be a positive integer',
      ],
    ])(
      'AC-7: %s is a 400 VALIDATION_ERROR on productId',
      async (_label, body, message) => {
        const res = await addToWishlist(body);

        expect(res.status).toBe(400);
        expect(ApiErrorSchema.parse(res.body)).toEqual({
          statusCode: 400,
          code: ErrorCode.VALIDATION_ERROR,
          message: 'Request validation failed',
          details: [{ path: 'productId', message }],
        });
        expect((await getWishlist()).items).toEqual([]);
      },
    );

    it('AC-7: an unexpected extra field is a 400 VALIDATION_ERROR with "Unknown field"', async () => {
      const res = await addToWishlist({ productId: 1, extra: true });

      expect(res.status).toBe(400);
      const body = ApiErrorSchema.parse(res.body);
      expect(body).toMatchObject({
        statusCode: 400,
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Request validation failed',
      });
      expect(body.details?.map((detail) => detail.message)).toEqual([
        'Unknown field',
      ]);
      expect((await getWishlist()).items).toEqual([]);
    });

    it('AC-7: a JSON array body is a 400 VALIDATION_ERROR without raw zod text', async () => {
      const res = await addToWishlist([{ productId: 3 }]);

      expect(res.status).toBe(400);
      const body = ApiErrorSchema.parse(res.body);
      expect(body).toMatchObject({
        statusCode: 400,
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Request validation failed',
      });
      expect(body.details?.length).toBeGreaterThan(0);
      expect(JSON.stringify(body)).not.toContain('Invalid input');
      expect((await getWishlist()).items).toEqual([]);
    });

    it('AC-7: a missing body is a 400 VALIDATION_ERROR', async () => {
      const res = await http().post('/api/wishlist');

      expect(res.status).toBe(400);
      expect(ApiErrorSchema.parse(res.body)).toMatchObject({
        statusCode: 400,
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Request validation failed',
      });
    });

    it('AC-7, AC-18: a malformed JSON body is a 400 VALIDATION_ERROR "Request body must be a JSON object"', async () => {
      const res = await addToWishlist('{"productId": 3');

      expect(res.status).toBe(400);
      expect(res.headers['content-type']).toMatch(/application\/json/);
      const body = ApiErrorSchema.parse(res.body);
      expect(body).toMatchObject({
        statusCode: 400,
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Request body must be a JSON object',
      });
      expect(JSON.stringify(body)).not.toMatch(
        /Unexpected|position|SyntaxError/,
      );
    });

    it.each(['null', '"x"', '3'])(
      'AC-18: the JSON body %s is a 400 VALIDATION_ERROR "Request body must be a JSON object"',
      async (rawBody) => {
        const res = await addToWishlist(rawBody);

        expect(res.status).toBe(400);
        expect(res.headers['content-type']).toMatch(/application\/json/);
        const body = ApiErrorSchema.parse(res.body);
        expect(body).toMatchObject({
          statusCode: 400,
          code: ErrorCode.VALIDATION_ERROR,
          message: 'Request body must be a JSON object',
        });
        expect(res.text).not.toMatch(/Unexpected|position|SyntaxError/);
        expect((await getWishlist()).items).toEqual([]);
      },
    );

    it('AC-8: an unknown product 999 is a 404 PRODUCT_NOT_FOUND', async () => {
      const res = await addToWishlist({ productId: 999 });

      expect(res.status).toBe(404);
      expect(ApiErrorSchema.parse(res.body)).toEqual({
        statusCode: 404,
        code: ErrorCode.PRODUCT_NOT_FOUND,
        message: 'Product 999 does not exist',
      });
      expect((await getWishlist()).items).toEqual([]);
    });

    it('AC-8: adding the same product twice is a 409 ALREADY_IN_WISHLIST and keeps it once', async () => {
      expect((await addToWishlist({ productId: 3 })).status).toBe(201);

      const res = await addToWishlist({ productId: 3 });

      expect(res.status).toBe(409);
      expect(ApiErrorSchema.parse(res.body)).toEqual({
        statusCode: 409,
        code: ErrorCode.ALREADY_IN_WISHLIST,
        message: 'Product 3 is already in the wishlist',
      });
      expect(idsOf((await getWishlist()).items)).toEqual([3]);
    });
  });

  describe('DELETE /api/wishlist/:productId', () => {
    it('AC-9: removes an added product with 204 and an empty body', async () => {
      expect((await addToWishlist({ productId: 3 })).status).toBe(201);

      const res = await http().delete('/api/wishlist/3');

      expect(res.status).toBe(204);
      expect(res.text).toBe('');
      expect((await getWishlist()).items).toEqual([]);
    });

    it('AC-9: keeps the other products and their order', async () => {
      for (const productId of [3, 1, 5]) {
        expect((await addToWishlist({ productId })).status).toBe(201);
      }

      expect((await http().delete('/api/wishlist/1')).status).toBe(204);

      expect(idsOf((await getWishlist()).items)).toEqual([3, 5]);
    });

    it('AC-9: repeating the delete is a 404 NOT_IN_WISHLIST', async () => {
      expect((await addToWishlist({ productId: 3 })).status).toBe(201);
      expect((await http().delete('/api/wishlist/3')).status).toBe(204);

      const res = await http().delete('/api/wishlist/3');

      expect(res.status).toBe(404);
      expect(ApiErrorSchema.parse(res.body)).toEqual({
        statusCode: 404,
        code: ErrorCode.NOT_IN_WISHLIST,
        message: 'Product 3 is not in the wishlist',
      });
    });

    it('AC-9: deleting a product that is not in the catalog is a 404 NOT_IN_WISHLIST', async () => {
      const res = await http().delete('/api/wishlist/999');

      expect(res.status).toBe(404);
      expect(ApiErrorSchema.parse(res.body)).toEqual({
        statusCode: 404,
        code: ErrorCode.NOT_IN_WISHLIST,
        message: 'Product 999 is not in the wishlist',
      });
    });

    it.each(['abc', '0x10', '0', '-1', '1.5', '05', '9007199254740992'])(
      'AC-9: /api/wishlist/%s is a 400 VALIDATION_ERROR on productId',
      async (productId) => {
        const res = await http().delete(`/api/wishlist/${productId}`);

        expect(res.status).toBe(400);
        expect(ApiErrorSchema.parse(res.body)).toEqual({
          statusCode: 400,
          code: ErrorCode.VALIDATION_ERROR,
          message: 'Request validation failed',
          details: [
            { path: 'productId', message: 'Must be a positive integer' },
          ],
        });
      },
    );
  });
});
