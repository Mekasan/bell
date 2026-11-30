import { HttpStatus, Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import {
  bodyTooLarge,
  malformedJson,
  toApiError,
  unreadableBody,
  unsupportedBodyEncoding,
  type AppException,
} from './app.exception';

const logger = new Logger('RequestBody');

/** The `type` body-parser (http-errors) puts on the errors it raises. */
const BodyParserErrorType = {
  parseFailed: 'entity.parse.failed',
  tooLarge: 'entity.too.large',
  charsetUnsupported: 'charset.unsupported',
  encodingUnsupported: 'encoding.unsupported',
} as const;

interface BodyParserError {
  status: number;
  type?: unknown;
}

function isBodyParserError(error: unknown): error is BodyParserError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof error.status === 'number' &&
    error.status >= HttpStatus.BAD_REQUEST &&
    error.status < HttpStatus.INTERNAL_SERVER_ERROR
  );
}

function toAppException({ type }: BodyParserError): AppException {
  switch (type) {
    case BodyParserErrorType.parseFailed:
      return malformedJson();
    case BodyParserErrorType.tooLarge:
      return bodyTooLarge();
    case BodyParserErrorType.charsetUnsupported:
    case BodyParserErrorType.encodingUnsupported:
      return unsupportedBodyEncoding();
    default:
      return unreadableBody();
  }
}

/**
 * Nest's router rewrites body-parser errors into a plain `BadRequestException`
 * before filters run and loses their type, so they are answered here, right
 * after the parser. Client mistakes are logged at warn level, without a stack.
 */
export function respondToBodyError(
  error: unknown,
  _request: Request,
  response: Response,
  next: NextFunction,
): void {
  if (!isBodyParserError(error)) {
    next(error);
    return;
  }
  const exception = toAppException(error);
  logger.warn(`${exception.statusCode} ${exception.message}`);
  response.status(exception.statusCode).json(toApiError(exception));
}
