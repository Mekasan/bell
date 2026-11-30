import { describe, expect, it } from 'vitest';
import { catchError } from '../test-utils/catch-error';
import { validateEnv, type Env } from './env.schema';

describe('validateEnv', () => {
  it('AC-1: applies the defaults when the variables are missing', () => {
    const expected: Env = {
      PORT: 3000,
      CORS_ORIGIN: 'http://localhost:5173',
      NODE_ENV: 'development',
    };
    expect(validateEnv({})).toEqual(expected);
  });

  it('AC-1: coerces PORT to a number and keeps valid values', () => {
    const env = validateEnv({
      PORT: '8080',
      CORS_ORIGIN: 'https://shop.example.com',
      NODE_ENV: 'production',
    });
    expect(env).toEqual({
      PORT: 8080,
      CORS_ORIGIN: 'https://shop.example.com',
      NODE_ENV: 'production',
    });
  });

  it.each(['1', '65535'])('AC-1: accepts the boundary PORT %j', (port) => {
    expect(validateEnv({ PORT: port }).PORT).toBe(Number(port));
  });

  it.each(['development', 'test', 'production'] as const)(
    'AC-1: accepts NODE_ENV %j',
    (nodeEnv) => {
      expect(validateEnv({ NODE_ENV: nodeEnv }).NODE_ENV).toBe(nodeEnv);
    },
  );

  it('AC-1: ignores unrelated environment variables', () => {
    expect(validateEnv({ PATH: '/usr/bin', HOME: '/home/app' })).toEqual({
      PORT: 3000,
      CORS_ORIGIN: 'http://localhost:5173',
      NODE_ENV: 'development',
    });
  });

  it.each(['abc', '0', '70000', '65536', '3000.5', '-1'])(
    'AC-1: throws an error naming PORT for PORT=%j',
    (port) => {
      expect(() => validateEnv({ PORT: port })).toThrow(/PORT/);
    },
  );

  it.each(['not-a-url', 'ftp://x.y'])(
    'AC-1: throws an error naming CORS_ORIGIN for CORS_ORIGIN=%j',
    (origin) => {
      expect(() => validateEnv({ CORS_ORIGIN: origin })).toThrow(/CORS_ORIGIN/);
    },
  );

  it('AC-1: names only the invalid variable', () => {
    expect(() => validateEnv({ PORT: 'abc' })).not.toThrow(/CORS_ORIGIN/);
    expect(() => validateEnv({ CORS_ORIGIN: 'not-a-url' })).not.toThrow(/PORT/);
  });

  it('AC-1: throws an error naming NODE_ENV for an unknown environment', () => {
    expect(() => validateEnv({ NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });

  it('AC-1: lists every invalid variable in one message, separated by "; "', () => {
    const error = catchError(() =>
      validateEnv({ PORT: 'abc', NODE_ENV: 'staging' }),
    );

    expect(error).toBeInstanceOf(Error);
    expect(error).toHaveProperty(
      'message',
      'Invalid environment configuration. ' +
        'PORT: Must be an integer from 1 to 65535; ' +
        'NODE_ENV: Must be one of: development, test, production',
    );
  });
});
