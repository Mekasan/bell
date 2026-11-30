import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ApiErrorSchema,
  ErrorCode,
  StoreNameResponseSchema,
} from '@catalog/shared';
import { createTestApp } from './test-utils/create-test-app';

const ALLOWED_ORIGIN = 'http://localhost:5173';

describe('App (HTTP)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    app = await createTestApp();
  });

  afterEach(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  describe('GET /api/store-name', () => {
    it('AC-13: returns 200 with the store name', async () => {
      const res = await http().get('/api/store-name');

      expect(res.status).toBe(200);
      expect(StoreNameResponseSchema.parse(res.body)).toEqual({
        name: 'The Tech Library',
      });
    });

    it('AC-13: is served under the /api prefix only', async () => {
      const res = await http().get('/store-name');

      expect(res.status).toBe(404);
      expect(ApiErrorSchema.parse(res.body).code).toBe(ErrorCode.NOT_FOUND);
    });
  });

  describe('unknown routes', () => {
    it.each([
      ['GET', '/api/does-not-exist'],
      ['GET', '/api/products/1'],
      ['POST', '/api/does-not-exist'],
      ['PUT', '/api/wishlist'],
    ] as const)(
      'AC-10: %s %s is a 404 NOT_FOUND "Route not found"',
      async (method, path) => {
        const req =
          method === 'GET'
            ? http().get(path)
            : method === 'POST'
              ? http().post(path)
              : http().put(path);
        const res = await req;

        expect(res.status).toBe(404);
        expect(ApiErrorSchema.parse(res.body)).toEqual({
          statusCode: 404,
          code: ErrorCode.NOT_FOUND,
          message: 'Route not found',
        });
      },
    );
  });

  describe('CORS', () => {
    it('AC-14: allows the configured origin', async () => {
      const res = await http()
        .get('/api/store-name')
        .set('Origin', ALLOWED_ORIGIN);

      expect(res.status).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBe(ALLOWED_ORIGIN);
    });

    it('AC-14: sends no allow-origin header for another origin', async () => {
      const res = await http()
        .get('/api/store-name')
        .set('Origin', 'http://evil.example.com');

      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });

    it('AC-14: answers a preflight from the configured origin', async () => {
      const res = await http()
        .options('/api/wishlist')
        .set('Origin', ALLOWED_ORIGIN)
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'content-type');

      expect(res.status).toBeLessThan(300);
      expect(res.headers['access-control-allow-origin']).toBe(ALLOWED_ORIGIN);
    });

    it('AC-14: does not allow a preflight from another origin', async () => {
      const res = await http()
        .options('/api/wishlist')
        .set('Origin', 'http://evil.example.com')
        .set('Access-Control-Request-Method', 'POST');

      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });
  });
});
