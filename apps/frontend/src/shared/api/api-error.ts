import type { ApiError as ApiErrorBody, ErrorCode } from '@catalog/shared';

/** Codes the client itself produces, in addition to the server's `ErrorCode`. */
export type ClientErrorCode = 'NETWORK_ERROR' | 'INVALID_RESPONSE';
export type ApiErrorCode = ErrorCode | ClientErrorCode;

export interface ApiErrorInit {
  status: number;
  code: ApiErrorCode;
  message: string;
  details?: ApiErrorBody['details'];
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details?: ApiErrorBody['details'];

  constructor({ status, code, message, details }: ApiErrorInit) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const GENERIC_MESSAGE = 'Something went wrong. Please try again.';

const USER_MESSAGES: Partial<Record<ApiErrorCode, string>> = {
  VALIDATION_ERROR: 'Please check your input and try again.',
  PRODUCT_NOT_FOUND: 'This product is no longer available.',
  ALREADY_IN_WISHLIST: 'This product is already in your wishlist.',
  NOT_IN_WISHLIST: 'This product is no longer in your wishlist.',
  NETWORK_ERROR: "Can't reach the server. Check your connection and try again.",
};

/** Fixed, user-facing text for an error. Never exposes the server's message. */
export function getUserMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return USER_MESSAGES[error.code] ?? GENERIC_MESSAGE;
  }
  return GENERIC_MESSAGE;
}
