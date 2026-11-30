import { describe, expect, it } from 'vitest';
import { ErrorCode } from '@catalog/shared';
import {
  AppException,
  alreadyInWishlist,
  notInWishlist,
  productNotFound,
  validationFailed,
} from './app.exception';

describe('AppException', () => {
  it('AC-7: exposes the status code, code, message and details it was built with', () => {
    const details = [{ path: 'productId', message: 'Required' }];
    const exception = new AppException(
      400,
      ErrorCode.VALIDATION_ERROR,
      'Request validation failed',
      details,
    );

    expect(exception).toBeInstanceOf(Error);
    expect(exception).toMatchObject({
      statusCode: 400,
      code: ErrorCode.VALIDATION_ERROR,
      message: 'Request validation failed',
      details,
    });
  });

  it('AC-8: productNotFound builds a 404 PRODUCT_NOT_FOUND with the id in the message', () => {
    const exception = productNotFound(42);
    expect(exception).toBeInstanceOf(AppException);
    expect(exception).toMatchObject({
      statusCode: 404,
      code: ErrorCode.PRODUCT_NOT_FOUND,
      message: 'Product 42 does not exist',
    });
  });

  it('AC-8: alreadyInWishlist builds a 409 ALREADY_IN_WISHLIST with the id in the message', () => {
    const exception = alreadyInWishlist(3);
    expect(exception).toBeInstanceOf(AppException);
    expect(exception).toMatchObject({
      statusCode: 409,
      code: ErrorCode.ALREADY_IN_WISHLIST,
      message: 'Product 3 is already in the wishlist',
    });
  });

  it('AC-9: notInWishlist builds a 404 NOT_IN_WISHLIST with the id in the message', () => {
    const exception = notInWishlist(7);
    expect(exception).toBeInstanceOf(AppException);
    expect(exception).toMatchObject({
      statusCode: 404,
      code: ErrorCode.NOT_IN_WISHLIST,
      message: 'Product 7 is not in the wishlist',
    });
  });

  it('AC-7: validationFailed builds a 400 VALIDATION_ERROR carrying the details', () => {
    const details = [
      { path: 'search', message: 'Must be at most 100 characters' },
    ];
    const exception = validationFailed(details);
    expect(exception).toBeInstanceOf(AppException);
    expect(exception).toMatchObject({
      statusCode: 400,
      code: ErrorCode.VALIDATION_ERROR,
      message: 'Request validation failed',
      details,
    });
  });
});
