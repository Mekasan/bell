import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { ApiExceptionFilter } from './common/api-exception.filter';
import { respondToBodyError } from './common/request-body-error';
import type { Env } from './config/env.schema';

export function configureApp(app: NestExpressApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // First, so every response, including body-error ones, carries the headers.
  app.use(helmet());
  app.setGlobalPrefix('api');
  app.enableCors({
    // An array makes the cors package echo the origin only on a match.
    origin: [new URL(config.get('CORS_ORIGIN', { infer: true })).origin],
    methods: ['GET', 'POST', 'DELETE'],
  });
  app.useBodyParser('json');
  app.use(respondToBodyError);
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();
}
