import type { ArgumentMetadata, PipeTransform } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  AddToWishlistSchema,
  ErrorCode,
  ProductIdParamSchema,
  ProductQuerySchema,
} from '@catalog/shared';
import { catchError } from '../test-utils/catch-error';
import { AppException } from './app.exception';
import { ZodValidationPipe } from './zod-validation.pipe';

// The pipe is used through Nest's PipeTransform interface, as Nest calls it.
const body: ArgumentMetadata = { type: 'body' };
const param: ArgumentMetadata = { type: 'param', data: 'productId' };

describe('ZodValidationPipe', () => {
  it('AC-6: returns the parsed value when the input is valid', () => {
    const pipe: PipeTransform = new ZodValidationPipe(AddToWishlistSchema);
    expect(pipe.transform({ productId: 3 }, body)).toEqual({ productId: 3 });
  });

  it('AC-9: returns the transformed value, not the raw input', () => {
    const pipe: PipeTransform = new ZodValidationPipe(
      ProductIdParamSchema,
      'productId',
    );
    expect(pipe.transform('12', param)).toBe(12);
  });

  it('AC-4: returns the normalised query (trimmed search, blank type removed)', () => {
    const pipe: PipeTransform = new ZodValidationPipe(ProductQuerySchema);
    expect(
      pipe.transform({ type: '', search: '  CODE  ' }, { type: 'query' }),
    ).toEqual({ search: 'CODE' });
  });

  it('AC-7: throws a 400 VALIDATION_ERROR AppException with one detail per issue', () => {
    const pipe: PipeTransform = new ZodValidationPipe(AddToWishlistSchema);
    const error = catchError(() => pipe.transform({}, body));

    expect(error).toBeInstanceOf(AppException);
    expect(error).toMatchObject({
      statusCode: 400,
      code: ErrorCode.VALIDATION_ERROR,
      message: 'Request validation failed',
      details: [{ path: 'productId', message: 'Required' }],
    });
  });

  it('AC-7: joins nested issue paths with dots', () => {
    const schema = z.object({
      filter: z.object({ ids: z.array(z.number({ error: 'Not a number' })) }),
    });
    const pipe: PipeTransform = new ZodValidationPipe(schema);
    const error = catchError(() =>
      pipe.transform({ filter: { ids: [1, 'x'] } }, body),
    );

    expect(error).toMatchObject({
      details: [{ path: 'filter.ids.1', message: 'Not a number' }],
    });
  });

  it('AC-7: reports every issue, not only the first', () => {
    const schema = z.object({
      a: z.string({ error: 'A is wrong' }),
      b: z.string({ error: 'B is wrong' }),
    });
    const pipe: PipeTransform = new ZodValidationPipe(schema);
    const error = catchError(() => pipe.transform({ a: 1, b: 2 }, body));

    expect(error).toMatchObject({
      details: [
        { path: 'a', message: 'A is wrong' },
        { path: 'b', message: 'B is wrong' },
      ],
    });
  });

  it('AC-9: uses the root path for issues on the value itself', () => {
    const pipe: PipeTransform = new ZodValidationPipe(
      ProductIdParamSchema,
      'productId',
    );
    const error = catchError(() => pipe.transform('abc', param));

    expect(error).toBeInstanceOf(AppException);
    expect(error).toMatchObject({
      statusCode: 400,
      code: ErrorCode.VALIDATION_ERROR,
      details: [{ path: 'productId', message: 'Must be a positive integer' }],
    });
  });

  it('AC-7: reports an unknown body field under its own key as "Unknown field"', () => {
    const pipe: PipeTransform = new ZodValidationPipe(AddToWishlistSchema);
    const error = catchError(() =>
      pipe.transform({ productId: 1, quantity: 2 }, body),
    );

    expect(error).toBeInstanceOf(AppException);
    expect(error).toMatchObject({
      statusCode: 400,
      code: ErrorCode.VALIDATION_ERROR,
      details: [{ path: 'quantity', message: 'Unknown field' }],
    });
  });

  it('AC-7: reports two unknown body fields as two details, one per key', () => {
    const pipe: PipeTransform = new ZodValidationPipe(AddToWishlistSchema);
    const error = catchError(() =>
      pipe.transform({ productId: 1, quantity: 2, note: 'gift' }, body),
    );

    expect(error).toBeInstanceOf(AppException);
    expect(error).toHaveProperty('details', [
      { path: 'quantity', message: 'Unknown field' },
      { path: 'note', message: 'Unknown field' },
    ]);
  });
});
