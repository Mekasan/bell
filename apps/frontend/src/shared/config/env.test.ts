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
