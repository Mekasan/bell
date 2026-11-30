import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ErrorCode, type ApiError } from '@catalog/shared';
import type { Response } from 'express';
import { AppException, ErrorMessage, toApiError } from './app.exception';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    if (response.headersSent) return;
    const body = this.toBody(exception);
    response.status(body.statusCode).json(body);
  }

  private toBody(exception: unknown): ApiError {
    if (exception instanceof AppException) return toApiError(exception);
    if (
      exception instanceof HttpException &&
      exception.getStatus() < HttpStatus.INTERNAL_SERVER_ERROR
    ) {
      return this.fromHttpException(exception);
    }
    this.logUnexpected(exception);
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: ErrorCode.INTERNAL_ERROR,
      message: ErrorMessage.internal,
    };
  }

  private fromHttpException(exception: HttpException): ApiError {
    const statusCode = exception.getStatus();
    if (statusCode === HttpStatus.NOT_FOUND) {
      return {
        statusCode,
        code: ErrorCode.NOT_FOUND,
        message: ErrorMessage.routeNotFound,
      };
    }
    return {
      statusCode,
      code: ErrorCode.VALIDATION_ERROR,
      message: ErrorMessage.requestRejected,
    };
  }

  private logUnexpected(exception: unknown): void {
    if (exception instanceof Error) {
      this.logger.error(exception.message, exception.stack);
    } else {
      this.logger.error(`Non-error thrown: ${String(exception)}`);
    }
  }
}
