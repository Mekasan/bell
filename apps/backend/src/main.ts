import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import type { Env } from './config/env.schema';

const BOOTSTRAP_CONTEXT = 'Bootstrap';

async function bootstrap(): Promise<void> {
  // Nest logs start-up errors itself (such as an invalid configuration, with
  // its stack) and exits with code 1, so they are not logged again here. Only
  // JSON bodies are accepted, so Nest's default body parsers are off (AC-21);
  // configureApp adds the JSON parser.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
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

// Only failures after Nest's own handling reach this catch, e.g. listen errors.
bootstrap().catch((error: unknown) => {
  Logger.error(
    'Backend failed to start',
    error instanceof Error ? error.stack : String(error),
    BOOTSTRAP_CONTEXT,
  );
  process.exit(1);
});
