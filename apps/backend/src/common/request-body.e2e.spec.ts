import { gzipSync } from 'node:zlib';
import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ApiErrorSchema,
  ErrorCode,
  StoreNameResponseSchema,
} from '@catalog/shared';
import {
  RecordingLogger,
  createTestApp,
  type LoggedEntry,
} from '../test-utils/create-test-app';

/** body-parser's default JSON limit is 100 kb (102 400 bytes); see decisions.md. */
const OVER_LIMIT_BODY = JSON.stringify({
  productId: 1,
  padding: 'x'.repeat(110 * 1024),
});

const TOO_LARGE = 'Request body is too large';
const UNSUPPORTED_ENCODING = 'Unsupported request body encoding';
const UNREADABLE = 'Request body could not be read';
const INTERNAL = 'Something went wrong. Please try again.';

/** Matches a V8 stack frame such as `at fn (file.js:1:2)` or a multi-line stack. */
/** A form body well over body-parser's 100 kb default (AC-21). */
const OVER_LIMIT_FORM_BODY = `productId=1&padding=${'x'.repeat(200 * 1024)}`;

/** The part of a response the assertions read; fits both supertest and fetch results. */
interface HttpResult {
  status: number;
  headers: Record<string, string | undefined>;
  body: unknown;
}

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

  /**
   * POSTs raw bytes with fetch. superagent JSON-serialises a Buffer sent with
   * `Content-Type: application/json`, so it cannot put gzip bytes on the wire.
   */
  async function postRawBytes(
    path: string,
    headers: Record<string, string>,
    bytes: Uint8Array<ArrayBuffer>,
  ): Promise<HttpResult> {
    if (!app) throw new Error('start() must be called first');
    await app.listen(0, '127.0.0.1');
    const res = await fetch(`${await app.getUrl()}${path}`, {
      method: 'POST',
      headers,
      body: bytes,
    });
    const text = await res.text();
    return {
      status: res.status,
      headers: Object.fromEntries(res.headers),
      body: JSON.parse(text) as unknown,
    };
  }

  async function expectApiError(
    res: HttpResult,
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
      await start();
      const compressed = new Uint8Array(gzipSync(OVER_LIMIT_BODY));
      expect(compressed.length).toBeLessThan(100 * 1024);
      // gzip magic bytes: the body on the wire really is gzip.
      expect([compressed[0], compressed[1]]).toEqual([0x1f, 0x8b]);

      const res = await postRawBytes(
        '/api/wishlist',
        {
          'Content-Type': 'application/json',
          'Content-Encoding': 'gzip',
        },
        compressed,
      );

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

    it('AC-16: the warning names the method, path, status and message of the rejected body', async () => {
      const http = await start();

      await http
        .post('/api/wishlist')
        .set('Content-Type', 'application/json')
        .send(OVER_LIMIT_BODY);

      const warnings = logger.entries.filter((entry) => entry.level === 'warn');
      expect(warnings).toHaveLength(1);
      expect(warnings[0]?.args[0]).toBe(`POST /api/wishlist: 413 ${TOO_LARGE}`);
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

  describe('non-JSON bodies (JSON-only API)', () => {
    function expectClientApiError(res: request.Response) {
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
      const body = ApiErrorSchema.parse(res.body);
      expect(body.statusCode).toBe(res.status);
      expect(Object.values(ErrorCode)).toContain(body.code);
      expect(typeof body.message).toBe('string');
    }

    it('AC-21: an oversized urlencoded body is a 4xx ApiError, never a 500', async () => {
      const http = await start();

      const res = await http
        .post('/api/wishlist')
        .set('Content-Type', 'application/x-www-form-urlencoded')
        .send(OVER_LIMIT_FORM_BODY);

      expectClientApiError(res);
    });

    it('AC-21: a urlencoded body with an unsupported charset is a 4xx ApiError, never a 500', async () => {
      const http = await start();

      const res = await http
        .post('/api/wishlist')
        .set('Content-Type', 'application/x-www-form-urlencoded; charset=foo')
        .send('productId=1');

      expectClientApiError(res);
    });
  });
});

describe('Errors that are not client body errors (HTTP)', () => {
  let app: INestApplication | undefined;
  let logger: RecordingLogger;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  /** Starts the app with a middleware ahead of the body parser that passes `injected` on as an error. */
  async function startPassing(injected: unknown) {
    logger = new RecordingLogger();
    const injectError = (
      _request: Request,
      _response: Response,
      next: NextFunction,
    ): void => {
      next(injected);
    };
    app = await createTestApp({
      logger,
      beforeSetup: (nestApp) => nestApp.use(injectError),
    });
    logger.entries.length = 0;
    return request(app.getHttpServer());
  }

  function warnings(): LoggedEntry[] {
    return logger.entries.filter((entry) => entry.level === 'warn');
  }

  async function expectInternalError(res: request.Response) {
    expect(res.status).toBe(500);
    expect(ApiErrorSchema.parse(res.body)).toEqual({
      statusCode: 500,
      code: ErrorCode.INTERNAL_ERROR,
      message: INTERNAL,
    });
  }

  it('AC-16: an Error that does not come from body-parser reaches the exception filter as a 500, not a 400', async () => {
    const http = await startPassing(new Error('secret detail'));

    const res = await http.get('/api/store-name');

    await expectInternalError(res);
    expect(logger.errorText()).toContain('secret detail');
    expect(warnings()).toEqual([]);
  });

  it('AC-16: an error object without a body-parser type reaches the exception filter as a 500, not a 400', async () => {
    const error = Object.assign(new Error('secret detail'), {
      status: 400,
      statusCode: 400,
      expose: true,
    });
    const http = await startPassing(error);

    const res = await http.get('/api/store-name');

    await expectInternalError(res);
    expect(warnings()).toEqual([]);
  });

  it.each(['stream.encoding.set', 'stream.not.readable'])(
    'AC-16: a body-parser error of the server-side type %s is a 500 INTERNAL_ERROR, not a 400',
    async (type) => {
      const error = Object.assign(new Error('secret detail'), {
        type,
        status: 500,
        statusCode: 500,
        expose: false,
      });
      const http = await startPassing(error);

      const res = await http.get('/api/store-name');

      await expectInternalError(res);
      expect(logger.errorText()).toContain('secret detail');
      expect(warnings()).toEqual([]);
    },
  );

  it('AC-16: a thrown string is passed on unchanged and logged as a non-Error by the filter', async () => {
    const http = await startPassing('secret detail');

    const res = await http.get('/api/store-name');

    await expectInternalError(res);
    expect(res.text).not.toContain('secret detail');
    expect(logger.errorText()).toContain('Non-error thrown: secret detail');
    expect(warnings()).toEqual([]);
  });

  it('AC-16: next(null) ahead of the body parser is not an error, so the request continues to its route', async () => {
    const http = await startPassing(null);

    const res = await http.get('/api/store-name');

    expect(res.status).toBe(200);
    expect(StoreNameResponseSchema.parse(res.body)).toEqual({
      name: expect.any(String),
    });
    expect(logger.entries.filter((entry) => entry.level === 'error')).toEqual(
      [],
    );
  });
});
