import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';

describe('parseEnv', () => {
  it('AC-1: defaults VITE_API_URL to http://localhost:3000/api when it is not set', () => {
    expect(parseEnv({}).VITE_API_URL).toBe('http://localhost:3000/api');
  });

  it('AC-1: accepts an explicit http(s) URL', () => {
    expect(
      parseEnv({ VITE_API_URL: 'https://api.example.com/api' }).VITE_API_URL,
    ).toBe('https://api.example.com/api');
  });

  it('AC-1: throws naming VITE_API_URL for a value that is not a URL', () => {
    expect(() => parseEnv({ VITE_API_URL: 'not-a-url' })).toThrow(
      /VITE_API_URL/,
    );
  });

  it('AC-1: throws naming VITE_API_URL for a non-http(s) URL', () => {
    expect(() => parseEnv({ VITE_API_URL: 'ftp://x.y' })).toThrow(
      /VITE_API_URL/,
    );
  });
});

describe('parseEnv: audit amendments', () => {
  const development = { DEV: true, PROD: false, MODE: 'development' };
  const production = { DEV: false, PROD: true, MODE: 'production' };

  it('AC-26: treats an empty VITE_API_URL as unset and uses the default', () => {
    expect(parseEnv({ ...development, VITE_API_URL: '' }).VITE_API_URL).toBe(
      'http://localhost:3000/api',
    );
  });

  it('AC-26: strips a trailing slash from VITE_API_URL', () => {
    expect(
      parseEnv({ ...development, VITE_API_URL: 'https://api.example.com/api/' })
        .VITE_API_URL,
    ).toBe('https://api.example.com/api');
  });

  it('AC-26: still uses the default when VITE_API_URL is missing outside production', () => {
    expect(parseEnv(development).VITE_API_URL).toBe(
      'http://localhost:3000/api',
    );
  });

  it('AC-26: throws naming VITE_API_URL when it is missing in production mode', () => {
    expect(() => parseEnv(production)).toThrow(/VITE_API_URL/);
  });

  it('AC-26: throws naming VITE_API_URL when it is empty in production mode', () => {
    expect(() => parseEnv({ ...production, VITE_API_URL: '' })).toThrow(
      /VITE_API_URL/,
    );
  });

  it('AC-26: accepts an explicit VITE_API_URL in production mode', () => {
    expect(
      parseEnv({ ...production, VITE_API_URL: 'https://api.example.com/api' })
        .VITE_API_URL,
    ).toBe('https://api.example.com/api');
  });
});
