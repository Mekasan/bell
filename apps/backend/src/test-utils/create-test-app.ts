import type { LoggerService, LogLevel, Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../app.module';
import { configureApp } from '../app.setup';

export interface CreateTestAppOptions {
  /** Extra controllers mounted next to `AppModule`, e.g. a controller that throws. */
  controllers?: Type<unknown>[];
  /** Logger for the app; logging is off by default to keep test output clean. */
  logger?: LoggerService | false;
  /** Runs before `configureApp`, e.g. to mount a middleware ahead of the global setup. */
  beforeSetup?: (app: NestExpressApplication) => void;
}

/**
 * Builds a fresh app from `AppModule` with the same global setup as `main.ts`.
 * Call once per test so the in-memory wishlist starts empty; close it after the test.
 */
export async function createTestApp(
  options: CreateTestAppOptions = {},
): Promise<NestExpressApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  }).compile();

  // bodyParser: false as in main.ts: only the JSON parser from configureApp runs (AC-21).
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    bodyParser: false,
    logger: options.logger ?? false,
  });
  options.beforeSetup?.(app);
  configureApp(app);
  await app.init();
  return app;
}

export interface LoggedEntry {
  level: LogLevel;
  args: unknown[];
}

/** A `LoggerService` that records every call, so tests can inspect what was logged. */
export class RecordingLogger implements LoggerService {
  readonly entries: LoggedEntry[] = [];

  log(...args: unknown[]): void {
    this.entries.push({ level: 'log', args });
  }

  error(...args: unknown[]): void {
    this.entries.push({ level: 'error', args });
  }

  warn(...args: unknown[]): void {
    this.entries.push({ level: 'warn', args });
  }

  debug(...args: unknown[]): void {
    this.entries.push({ level: 'debug', args });
  }

  verbose(...args: unknown[]): void {
    this.entries.push({ level: 'verbose', args });
  }

  fatal(...args: unknown[]): void {
    this.entries.push({ level: 'fatal', args });
  }

  /** Everything logged at `error` level, with errors expanded to their stack. */
  errorText(): string {
    return this.entries
      .filter((entry) => entry.level === 'error')
      .flatMap((entry) => entry.args)
      .map((arg) => (arg instanceof Error ? (arg.stack ?? arg.message) : arg))
      .map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg)))
      .join('\n');
  }
}
