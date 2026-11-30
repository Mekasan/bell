import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import type { Env } from './config/env.schema';

const BOOTSTRAP_CONTEXT = 'Bootstrap';

async function bootstrap(): Promise<void> {
  // abortOnError: false makes Nest throw start-up errors (such as an invalid
  // configuration) instead of calling process.exit, so the catch below logs
  // them once.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    abortOnError: false,
  });
  configureApp(app);

  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const port = config.get('PORT', { infer: true });
  await app.listen(port);
  Logger.log(
    `Backend listening on http://localhost:${port}`,
    BOOTSTRAP_CONTEXT,
  );
}

bootstrap().catch((error: unknown) => {
  Logger.error(
    'Backend failed to start',
    error instanceof Error ? error.stack : String(error),
    BOOTSTRAP_CONTEXT,
  );
  process.exit(1);
});
