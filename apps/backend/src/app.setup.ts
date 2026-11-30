import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { ApiExceptionFilter } from './common/api-exception.filter';
import { malformedJson, toApiError } from './common/app.exception';
import type { Env } from './config/env.schema';

/** body-parser marks a JSON syntax error with this `type`. */
function isJsonParseError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    error.type === 'entity.parse.failed'
  );
}

/**
 * Nest's router rewrites body-parser errors into a plain `BadRequestException`
 * before filters run, so a malformed JSON body is answered here, right after the parser.
 */
function respondToMalformedJson(
  error: unknown,
  _request: Request,
  response: Response,
  next: NextFunction,
): void {
  if (!isJsonParseError(error)) {
    next(error);
    return;
  }
  const exception = malformedJson();
  response.status(exception.statusCode).json(toApiError(exception));
}

export function configureApp(app: NestExpressApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  app.setGlobalPrefix('api');
  app.enableCors({
    // An array makes the cors package echo the origin only on a match.
    origin: [new URL(config.get('CORS_ORIGIN', { infer: true })).origin],
    methods: ['GET', 'POST', 'DELETE'],
  });
  app.useBodyParser('json');
  app.use(respondToMalformedJson);
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();
}
