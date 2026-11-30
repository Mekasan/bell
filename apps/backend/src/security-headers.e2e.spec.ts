import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp } from './test-utils/create-test-app';

describe('Security headers (HTTP)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    app = await createTestApp();
  });

  afterEach(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  function expectSecurityHeaders(res: request.Response) {
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers).not.toHaveProperty('x-powered-by');
  }

  it('AC-19: a successful response sends nosniff and no x-powered-by', async () => {
    const res = await http().get('/api/store-name');

    expect(res.status).toBe(200);
    expectSecurityHeaders(res);
  });

  it('AC-19: an unknown-route error response sends nosniff and no x-powered-by', async () => {
    const res = await http().get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expectSecurityHeaders(res);
  });

  it('AC-19: a request-body error response sends nosniff and no x-powered-by', async () => {
    const res = await http()
      .post('/api/wishlist')
      .set('Content-Type', 'application/json')
      .send('{"productId": 3');

    expect(res.status).toBe(400);
    expectSecurityHeaders(res);
  });
});
