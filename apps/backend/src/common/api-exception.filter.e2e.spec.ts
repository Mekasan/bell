import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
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
});
