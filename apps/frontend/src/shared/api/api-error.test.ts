import { describe, expect, it } from 'vitest';
import { ApiError, getUserMessage } from './api-error';

const SERVER_MESSAGE = 'SQLSTATE 42P01 at db-primary:5432';
const GENERIC = 'Something went wrong. Please try again.';

describe('ApiError', () => {
  it('AC-2: is an Error carrying status, code, message and details', () => {
    const details = [
      { path: 'productId', message: 'Must be a positive integer' },
    ];
    const error = new ApiError({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      details,
    });

    expect(error).toBeInstanceOf(Error);
    expect(error.status).toBe(400);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.message).toBe('Validation failed');
    expect(error.details).toEqual(details);
  });
});

describe('getUserMessage', () => {
  it.each([
    [400, 'VALIDATION_ERROR', 'Please check your input and try again.'],
    [404, 'PRODUCT_NOT_FOUND', 'This product is no longer available.'],
    [409, 'ALREADY_IN_WISHLIST', 'This product is already in your wishlist.'],
    [404, 'NOT_IN_WISHLIST', 'This product is no longer in your wishlist.'],
    [
      0,
      'NETWORK_ERROR',
      "Can't reach the server. Check your connection and try again.",
    ],
  ] as const)(
    'AC-3: maps %i %s to its fixed user text',
    (status, code, expected) => {
      const error = new ApiError({ status, code, message: SERVER_MESSAGE });

      expect(getUserMessage(error)).toBe(expected);
    },
  );

  it.each([
    [500, 'INTERNAL_ERROR'],
    [404, 'NOT_FOUND'],
    [200, 'INVALID_RESPONSE'],
  ] as const)('AC-3: maps %i %s to the generic text', (status, code) => {
    const error = new ApiError({ status, code, message: SERVER_MESSAGE });

    expect(getUserMessage(error)).toBe(GENERIC);
  });

  it.each([
    ['an Error', new Error(SERVER_MESSAGE)],
    ['a string', SERVER_MESSAGE],
    ['undefined', undefined],
    ['null', null],
    [
      'an ApiError-like plain object',
      { code: 'VALIDATION_ERROR', message: SERVER_MESSAGE },
    ],
  ])('AC-3: returns the generic text for %s', (_label, value) => {
    expect(getUserMessage(value)).toBe(GENERIC);
  });

  it('AC-3: never returns the server message', () => {
    const codes = [
      'VALIDATION_ERROR',
      'PRODUCT_NOT_FOUND',
      'ALREADY_IN_WISHLIST',
      'NOT_IN_WISHLIST',
      'NOT_FOUND',
      'INTERNAL_ERROR',
      'NETWORK_ERROR',
      'INVALID_RESPONSE',
    ] as const;

    for (const code of codes) {
      const error = new ApiError({
        status: 400,
        code,
        message: SERVER_MESSAGE,
      });
      expect(getUserMessage(error)).not.toContain(SERVER_MESSAGE);
    }
  });
});
