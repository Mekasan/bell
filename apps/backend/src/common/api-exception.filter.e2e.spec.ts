import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
  type INestApplication,
} from '@nestjs/common';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiErrorSchema, ErrorCode } from '@catalog/shared';
import { RecordingLogger, createTestApp } from '../test-utils/create-test-app';

const GENERIC_MESSAGE = 'Something went wrong. Please try again.';

@Controller('test-errors')
class ThrowingController {
  @Get('plain')
  plain(): never {
    throw new Error('secret detail');
  }

  @Get('bad-request')
  badRequest(): never {
    throw new BadRequestException('Bad input');
  }

  @Get('not-found')
  notFound(): never {
    throw new NotFoundException();
  }

  @Get('forbidden')
  forbidden(): never {
    throw new ForbiddenException();
  }

  @Get('forbidden-secret')
  forbiddenSecret(): never {
    throw new ForbiddenException('secret detail');
  }

  @Get('bad-request-secret')
  badRequestSecret(): never {
    throw new BadRequestException('secret detail');
  }

  @Get('method-not-allowed-secret')
  methodNotAllowedSecret(): never {
    throw new HttpException('secret detail', HttpStatus.METHOD_NOT_ALLOWED);
  }

  @Get('unprocessable-secret')
  unprocessableSecret(): never {
    throw new UnprocessableEntityException({
      message: 'secret detail',
      error: 'secret detail',
    });
  }

  @Get('not-found-secret')
  notFoundSecret(): never {
    throw new NotFoundException('secret detail');
  }

  @Get('internal-server-error-secret')
  internalServerErrorSecret(): never {
    throw new InternalServerErrorException('secret detail');
  }

  @Get('service-unavailable-secret')
  serviceUnavailableSecret(): never {
    throw new ServiceUnavailableException('secret detail');
  }

  @Get('non-error')
  nonError(): never {
    // Deliberately not an Error: some libraries throw plain values.
    throw 'secret detail';
  }
}

describe('ApiExceptionFilter (HTTP)', () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function start(logger?: RecordingLogger) {
    app = await createTestApp({ controllers: [ThrowingController], logger });
    return request(app.getHttpServer());
  }

  it('AC-10: turns a plain Error into a 500 INTERNAL_ERROR with a generic message', async () => {
    const http = await start();

    const res = await http.get('/api/test-errors/plain');

    expect(res.status).toBe(500);
    expect(ApiErrorSchema.parse(res.body)).toEqual({
      statusCode: 500,
      code: ErrorCode.INTERNAL_ERROR,
      message: GENERIC_MESSAGE,
    });
  });

  it('AC-10: never sends the original error message or stack to the client', async () => {
    const http = await start();

    const res = await http.get('/api/test-errors/plain');

    expect(res.status).toBe(500);
    expect(res.text).not.toContain('secret detail');
    expect(res.text).not.toContain('ThrowingController');
    expect(res.text).not.toMatch(/\bat .+:\d+:\d+/);
  });

  it('AC-10: logs the original error with its stack through the Nest logger', async () => {
    const logger = new RecordingLogger();
    const http = await start(logger);

    await http.get('/api/test-errors/plain');

    const logged = logger.errorText();
    expect(logged).toContain('secret detail');
    expect(logged).toMatch(/ThrowingController|\bat .+:\d+:\d+/);
  });

  it('AC-10: maps a BadRequestException to 400 VALIDATION_ERROR in the unified shape', async () => {
    const http = await start();

    const res = await http.get('/api/test-errors/bad-request');

    expect(res.status).toBe(400);
    const body = ApiErrorSchema.parse(res.body);
    expect(body.statusCode).toBe(400);
    expect(body.code).toBe(ErrorCode.VALIDATION_ERROR);
  });

  it('AC-10: maps a NotFoundException to 404 NOT_FOUND in the unified shape', async () => {
    const http = await start();

    const res = await http.get('/api/test-errors/not-found');

    expect(res.status).toBe(404);
    const body = ApiErrorSchema.parse(res.body);
    expect(body.statusCode).toBe(404);
    expect(body.code).toBe(ErrorCode.NOT_FOUND);
  });

  it('AC-10: keeps the status of any other HttpException in the unified shape', async () => {
    const http = await start();

    const res = await http.get('/api/test-errors/forbidden');

    expect(res.status).toBe(403);
    expect(ApiErrorSchema.parse(res.body).statusCode).toBe(403);
  });

  it.each([
    ['ForbiddenException', 'forbidden-secret', 403],
    ['BadRequestException', 'bad-request-secret', 400],
    ['HttpException(405)', 'method-not-allowed-secret', 405],
    ['UnprocessableEntityException', 'unprocessable-secret', 422],
  ])(
    'AC-17: a %s keeps its status with VALIDATION_ERROR "Request could not be processed"',
    async (_label, path, statusCode) => {
      const http = await start();

      const res = await http.get(`/api/test-errors/${path}`);

      expect(res.status).toBe(statusCode);
      expect(res.headers['content-type']).toMatch(/application\/json/);
      expect(ApiErrorSchema.parse(res.body)).toEqual({
        statusCode,
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Request could not be processed',
      });
      expect(res.text).not.toContain('secret detail');
    },
  );

  it('AC-17: a NotFoundException stays a 404 NOT_FOUND "Route not found" without its own message', async () => {
    const http = await start();

    const res = await http.get('/api/test-errors/not-found-secret');

    expect(res.status).toBe(404);
    expect(ApiErrorSchema.parse(res.body)).toEqual({
      statusCode: 404,
      code: ErrorCode.NOT_FOUND,
      message: 'Route not found',
    });
    expect(res.text).not.toContain('secret detail');
  });

  it.each([
    ['InternalServerErrorException (500)', 'internal-server-error-secret'],
    ['ServiceUnavailableException (503)', 'service-unavailable-secret'],
  ])(
    'AC-10: an HttpException with a 5xx status such as %s becomes a 500 INTERNAL_ERROR with the generic message',
    async (_label, path) => {
      const http = await start();

      const res = await http.get(`/api/test-errors/${path}`);

      expect(res.status).toBe(500);
      expect(ApiErrorSchema.parse(res.body)).toEqual({
        statusCode: 500,
        code: ErrorCode.INTERNAL_ERROR,
        message: GENERIC_MESSAGE,
      });
      expect(res.text).not.toContain('secret detail');
    },
  );

  it.each([
    ['InternalServerErrorException (500)', 'internal-server-error-secret'],
    ['ServiceUnavailableException (503)', 'service-unavailable-secret'],
  ])(
    'AC-10: logs an HttpException with a 5xx status such as %s as an unexpected error',
    async (_label, path) => {
      const logger = new RecordingLogger();
      const http = await start(logger);

      await http.get(`/api/test-errors/${path}`);

      expect(logger.errorText()).toContain('secret detail');
    },
  );

  it('AC-10: does not log a 4xx HttpException as an unexpected error', async () => {
    const logger = new RecordingLogger();
    const http = await start(logger);

    await http.get('/api/test-errors/forbidden-secret');

    expect(logger.errorText()).not.toContain('secret detail');
  });

  it('AC-10: turns a thrown non-Error value into a 500 INTERNAL_ERROR with the generic message', async () => {
    const http = await start();

    const res = await http.get('/api/test-errors/non-error');

    expect(res.status).toBe(500);
    expect(ApiErrorSchema.parse(res.body)).toEqual({
      statusCode: 500,
      code: ErrorCode.INTERNAL_ERROR,
      message: GENERIC_MESSAGE,
    });
    expect(res.text).not.toContain('secret detail');
  });

  it('AC-10: logs a thrown non-Error value as "Non-error thrown: <value>"', async () => {
    const logger = new RecordingLogger();
    const http = await start(logger);

    await http.get('/api/test-errors/non-error');

    const errors = logger.entries.filter((entry) => entry.level === 'error');
    expect(errors).toHaveLength(1);
    expect(errors[0]?.args[0]).toBe('Non-error thrown: secret detail');
  });
});
