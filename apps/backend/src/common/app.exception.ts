import { HttpStatus } from '@nestjs/common';
import { ErrorCode, type ApiError } from '@catalog/shared';

/** Client-facing texts of errors raised outside the shared schemas. */
export const ErrorMessage = {
  validationFailed: 'Request validation failed',
  bodyNotJsonObject: 'Request body must be a JSON object',
  bodyTooLarge: 'Request body is too large',
  bodyEncodingUnsupported: 'Unsupported request body encoding',
  bodyUnreadable: 'Request body could not be read',
  requestRejected: 'Request could not be processed',
  routeNotFound: 'Route not found',
  internal: 'Something went wrong. Please try again.',
} as const;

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
    HttpStatus.NOT_FOUND,
    ErrorCode.PRODUCT_NOT_FOUND,
    `Product ${id} does not exist`,
  );
}

export function alreadyInWishlist(id: number): AppException {
  return new AppException(
    HttpStatus.CONFLICT,
    ErrorCode.ALREADY_IN_WISHLIST,
    `Product ${id} is already in the wishlist`,
  );
}

export function notInWishlist(id: number): AppException {
  return new AppException(
    HttpStatus.NOT_FOUND,
    ErrorCode.NOT_IN_WISHLIST,
    `Product ${id} is not in the wishlist`,
  );
}

export function validationFailed(details: ApiErrorDetails): AppException {
  return new AppException(
    HttpStatus.BAD_REQUEST,
    ErrorCode.VALIDATION_ERROR,
    ErrorMessage.validationFailed,
    details,
  );
}

export function malformedJson(): AppException {
  return new AppException(
    HttpStatus.BAD_REQUEST,
    ErrorCode.VALIDATION_ERROR,
    ErrorMessage.bodyNotJsonObject,
  );
}

export function bodyTooLarge(): AppException {
  return new AppException(
    HttpStatus.PAYLOAD_TOO_LARGE,
    ErrorCode.VALIDATION_ERROR,
    ErrorMessage.bodyTooLarge,
  );
}

export function unsupportedBodyEncoding(): AppException {
  return new AppException(
    HttpStatus.UNSUPPORTED_MEDIA_TYPE,
    ErrorCode.VALIDATION_ERROR,
    ErrorMessage.bodyEncodingUnsupported,
  );
}

export function unreadableBody(): AppException {
  return new AppException(
    HttpStatus.BAD_REQUEST,
    ErrorCode.VALIDATION_ERROR,
    ErrorMessage.bodyUnreadable,
  );
}

export function toApiError(exception: AppException): ApiError {
  const { statusCode, code, message, details } = exception;
  return details
    ? { statusCode, code, message, details }
    : { statusCode, code, message };
}
