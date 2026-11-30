import { describe, expect, it } from 'vitest';
import {
  ApiErrorSchema,
  ErrorCode,
  ErrorCodeSchema,
  type ApiError,
} from './index';

const expectedCodes = [
  'VALIDATION_ERROR',
  'PRODUCT_NOT_FOUND',
  'ALREADY_IN_WISHLIST',
  'NOT_IN_WISHLIST',
  'NOT_FOUND',
  'INTERNAL_ERROR',
];

describe('ErrorCode', () => {
  it('AC-6: maps every error code name to the same string value', () => {
    expect(ErrorCode).toEqual(
      Object.fromEntries(expectedCodes.map((code) => [code, code])),
    );
  });

  it.each(expectedCodes)('AC-6: ErrorCodeSchema accepts %s', (code) => {
    expect(ErrorCodeSchema.parse(code)).toBe(code);
  });

  it('AC-6: ErrorCodeSchema rejects an unknown code', () => {
    expect(ErrorCodeSchema.safeParse('TEAPOT').success).toBe(false);
  });
});

describe('ApiErrorSchema', () => {
  it('AC-6: accepts an error without details', () => {
    const error: ApiError = {
      statusCode: 404,
      code: ErrorCode.PRODUCT_NOT_FOUND,
      message: 'Product 42 was not found',
    };
    expect(ApiErrorSchema.parse(error)).toEqual(error);
  });

  it('AC-6: accepts an error with details', () => {
    const error: ApiError = {
      statusCode: 400,
      code: ErrorCode.VALIDATION_ERROR,
      message: 'Invalid request',
      details: [{ path: 'search', message: 'Too long' }],
    };
    expect(ApiErrorSchema.parse(error)).toEqual(error);
  });

  it('AC-6: rejects an unknown code', () => {
    const result = ApiErrorSchema.safeParse({
      statusCode: 418,
      code: 'TEAPOT',
      message: 'I am a teapot',
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([['code']]);
  });

  it('AC-6: rejects a non-integer statusCode', () => {
    expect(
      ApiErrorSchema.safeParse({
        statusCode: 400.5,
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Invalid request',
      }).success,
    ).toBe(false);
  });

  it('AC-6: rejects details entries without a path', () => {
    expect(
      ApiErrorSchema.safeParse({
        statusCode: 400,
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Invalid request',
        details: [{ message: 'Too long' }],
      }).success,
    ).toBe(false);
  });
});
