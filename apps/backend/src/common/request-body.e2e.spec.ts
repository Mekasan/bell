import { gzipSync } from 'node:zlib';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiErrorSchema, ErrorCode } from '@catalog/shared';
import { RecordingLogger, createTestApp } from '../test-utils/create-test-app';

/** body-parser's default JSON limit is 100 kb (102 400 bytes); see decisions.md. */
const OVER_LIMIT_BODY = JSON.stringify({
  productId: 1,
  padding: 'x'.repeat(110 * 1024),
});

const TOO_LARGE = 'Request body is too large';
const UNSUPPORTED_ENCODING = 'Unsupported request body encoding';
const UNREADABLE = 'Request body could not be read';

/** Matches a V8 stack frame such as `at fn (file.js:1:2)` or a multi-line stack. */
const STACK_FRAME = /\n\s+at |\bat .+:\d+:\d+/;

function carriesStack(arg: unknown): boolean {
  if (arg instanceof Error) return true;
  const text = typeof arg === 'string' ? arg : JSON.stringify(arg);
  return typeof text === 'string' && STACK_FRAME.test(text);
}

describe('Request-body errors (HTTP)', () => {
  let app: INestApplication | undefined;
  let logger: RecordingLogger;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function start() {
    logger = new RecordingLogger();
    app = await createTestApp({ logger });
    // Drop the bootstrap entries so only the request's own logging is inspected.
    logger.entries.length = 0;
    return request(app.getHttpServer());
  }

  async function expectApiError(
    res: request.Response,
    statusCode: number,
    message: string,
  ) {
    expect(res.status).toBe(statusCode);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(ApiErrorSchema.parse(res.body)).toEqual({
      statusCode,
      code: ErrorCode.VALIDATION_ERROR,
      message,
    });
    if (!app) throw new Error('start() must be called first');
    const wishlist = await request(app.getHttpServer()).get('/api/wishlist');
    expect(wishlist.body).toEqual({ items: [] });
  }

  function expectWarnedWithoutStack() {
    expect(logger.entries.some((entry) => entry.level === 'warn')).toBe(true);
    expect(logger.entries.filter((entry) => entry.level === 'error')).toEqual(
      [],
    );
    const withStack = logger.entries.filter((entry) =>
      entry.args.some(carriesStack),
    );
    expect(withStack).toEqual([]);
  }

  describe('body over the size limit', () => {
    it('AC-16: a JSON body over 100 kb is a 413 VALIDATION_ERROR "Request body is too large"', async () => {
      const http = await start();

      const res = await http
        .post('/api/wishlist')
        .set('Content-Type', 'application/json')
        .send(OVER_LIMIT_BODY);

      await expectApiError(res, 413, TOO_LARGE);
    });

    it('AC-16: a gzip body that inflates beyond 100 kb is a 413 VALIDATION_ERROR', async () => {
      const http = await start();
      const compressed = gzipSync(OVER_LIMIT_BODY);
      expect(compressed.length).toBeLessThan(100 * 1024);

      const res = await http
        .post('/api/wishlist')
        .set('Content-Type', 'application/json')
        .set('Content-Encoding', 'gzip')
        .send(compressed);

      await expectApiError(res, 413, TOO_LARGE);
    });

    it('AC-16: logs a too-large body at warn level without a stack', async () => {
      const http = await start();

      await http
        .post('/api/wishlist')
        .set('Content-Type', 'application/json')
        .send(OVER_LIMIT_BODY);

      expectWarnedWithoutStack();
    });
  });

  describe('unsupported charset or content encoding', () => {
    it.each(['iso-8859-1', 'utf-99'])(
      'AC-16: charset=%s is a 415 VALIDATION_ERROR "Unsupported request body encoding"',
      async (charset) => {
        const http = await start();

        const res = await http
          .post('/api/wishlist')
          .set('Content-Type', `application/json; charset=${charset}`)
          .send('{"productId":1}');

        await expectApiError(res, 415, UNSUPPORTED_ENCODING);
      },
    );

    it.each(['compress', 'x-unknown'])(
      'AC-16: Content-Encoding %s is a 415 VALIDATION_ERROR "Unsupported request body encoding"',
      async (encoding) => {
        const http = await start();

        const res = await http
          .post('/api/wishlist')
          .set('Content-Type', 'application/json')
          .set('Content-Encoding', encoding)
          .send('{"productId":1}');

        await expectApiError(res, 415, UNSUPPORTED_ENCODING);
      },
    );

    it('AC-16: logs an unsupported encoding at warn level without a stack', async () => {
      const http = await start();

      await http
        .post('/api/wishlist')
        .set('Content-Type', 'application/json')
        .set('Content-Encoding', 'compress')
        .send('{"productId":1}');

      expectWarnedWithoutStack();
    });
  });

  describe('body that cannot be decoded', () => {
    const postCorruptGzip = (http: Awaited<ReturnType<typeof start>>) =>
      http
        .post('/api/wishlist')
        .set('Content-Type', 'application/json')
        .set('Content-Encoding', 'gzip')
        .send('{"productId":1} is not gzip');

    it('AC-16: a corrupt gzip body is a 400 VALIDATION_ERROR "Request body could not be read"', async () => {
      const http = await start();

      const res = await postCorruptGzip(http);

      await expectApiError(res, 400, UNREADABLE);
      expect(res.text).not.toMatch(/incorrect header check|zlib|Z_DATA_ERROR/);
    });

    it('AC-16: logs a corrupt body at warn level without a stack', async () => {
      const http = await start();

      await postCorruptGzip(http);

      expectWarnedWithoutStack();
    });
  });
});
