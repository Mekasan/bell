import { Logger } from '@nestjs/common';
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

/**
 * The `type` body-parser and raw-body (http-errors) put on the client errors
 * they raise. `stream.encoding.set` and `stream.not.readable` are 500s caused
 * by server-side misuse, so they are left to the exception filter.
 */
const BodyParserErrorType = {
  parseFailed: 'entity.parse.failed',
  tooLarge: 'entity.too.large',
  charsetUnsupported: 'charset.unsupported',
  encodingUnsupported: 'encoding.unsupported',
  verifyFailed: 'entity.verify.failed',
  aborted: 'request.aborted',
  sizeInvalid: 'request.size.invalid',
  tooManyParameters: 'parameters.too.many',
} as const;

type BodyParserErrorType =
  (typeof BodyParserErrorType)[keyof typeof BodyParserErrorType];

const bodyParserErrorTypes: ReadonlySet<unknown> = new Set(
  Object.values(BodyParserErrorType),
);

interface BodyParserError {
  type?: BodyParserErrorType;
}

/** zlib codes start with `Z_`, Node's brotli codes with `ERR__ERROR_`. */
const decompressionCode = /^(Z_|ERR__ERROR_)/;

/**
 * body-parser re-labels a failed gunzip/inflate/brotli as a 400 but adds no
 * `type`, so those errors are recognised by the code of the decompressor.
 */
function isDecompressionError(error: object): boolean {
  return (
    'code' in error &&
    typeof error.code === 'string' &&
    decompressionCode.test(error.code)
  );
}

function isBodyParserError(error: unknown): error is BodyParserError {
  if (typeof error !== 'object' || error === null) return false;
  return (
    ('type' in error && bodyParserErrorTypes.has(error.type)) ||
    isDecompressionError(error)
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
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  if (!isBodyParserError(error)) {
    next(error);
    return;
  }
  const exception = toAppException(error);
  logger.warn(
    `${request.method} ${request.path}: ${exception.statusCode} ${exception.message}`,
  );
  response.status(exception.statusCode).json(toApiError(exception));
}
