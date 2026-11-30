import { ErrorCode, type ApiError } from '@catalog/shared';

export type ApiErrorDetails = NonNullable<ApiError['details']>;

export class AppException extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: ApiErrorDetails,
  ) {
    super(message);
    this.name = 'AppException';
  }
}

export function productNotFound(id: number): AppException {
  return new AppException(
    404,
    ErrorCode.PRODUCT_NOT_FOUND,
    `Product ${id} does not exist`,
  );
}

export function alreadyInWishlist(id: number): AppException {
  return new AppException(
    409,
    ErrorCode.ALREADY_IN_WISHLIST,
    `Product ${id} is already in the wishlist`,
  );
}

export function notInWishlist(id: number): AppException {
  return new AppException(
    404,
    ErrorCode.NOT_IN_WISHLIST,
    `Product ${id} is not in the wishlist`,
  );
}

export function validationFailed(details: ApiErrorDetails): AppException {
  return new AppException(
    400,
    ErrorCode.VALIDATION_ERROR,
    'Request validation failed',
    details,
  );
}

export function malformedJson(): AppException {
  return new AppException(
    400,
    ErrorCode.VALIDATION_ERROR,
    'Request body is not valid JSON',
  );
}

export function toApiError(exception: AppException): ApiError {
  const { statusCode, code, message, details } = exception;
  return details
    ? { statusCode, code, message, details }
    : { statusCode, code, message };
}
