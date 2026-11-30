import { afterAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createTestApp } from '../test-utils/create-test-app';

// Runs before the imports above are evaluated, so the config module sees it.
const CONFIGURED_ORIGIN = vi.hoisted(() => {
  const origin = 'https://shop.example.com';
  vi.stubEnv('CORS_ORIGIN', origin);
  return origin;
});

afterAll(() => {
  vi.unstubAllEnvs();
});

describe('CORS with a configured CORS_ORIGIN (HTTP)', () => {
  it('AC-14: allows the origin from CORS_ORIGIN and not the default one', async () => {
    const app = await createTestApp();
    try {
      const allowed = await request(app.getHttpServer())
        .get('/api/store-name')
        .set('Origin', CONFIGURED_ORIGIN);
      const other = await request(app.getHttpServer())
        .get('/api/store-name')
        .set('Origin', 'http://localhost:5173');

      expect(allowed.headers['access-control-allow-origin']).toBe(
        CONFIGURED_ORIGIN,
      );
      expect(other.headers['access-control-allow-origin']).toBeUndefined();
    } finally {
      await app.close();
    }
  });
});
