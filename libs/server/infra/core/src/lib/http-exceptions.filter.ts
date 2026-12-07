import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import type { Request, Response } from 'express';

import {
  CommonExceptionKeys,
  ErrorKey,
  HttpExceptionBody,
  HttpExceptionResponse,
} from '@chatjar/infra';

import { getExceptionStatusKey } from './exception-status';

@Catch()
export class HttpExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const body = this.toBody(exception);

    if (body.statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        exception instanceof Error ? exception.stack : exception,
      );
    }

    if (response.headersSent) {
      response.end();
      return;
    }

    const payload: HttpExceptionResponse = {
      ...body,
      path: request.originalUrl.split('?')[0],
      timestamp: new Date().toISOString(),
    };

    response.status(body.statusCode).json(payload);
  }

  private toBody(exception: unknown): HttpExceptionBody {
    if (exception instanceof HttpException) {
      return this.fromHttpException(exception);
    }

    if (this.isClientError(exception)) {
      return this.build(exception.statusCode, exception.message);
    }

    return this.build(
      HttpStatus.INTERNAL_SERVER_ERROR,
      'Internal server error',
    );
  }

  private fromHttpException(exception: HttpException): HttpExceptionBody {
    const body = exception.getResponse();

    if (this.isExceptionBody(body)) {
      return body;
    }

    const { message } = exception;

    // * Our own errors carry a body, so these two can only come from Nest itself
    if (exception instanceof NotFoundException) {
      return this.build(exception.getStatus(), 'Endpoint not found', [
        CommonExceptionKeys.EndpointNotFound,
      ]);
    }

    if (exception instanceof BadRequestException && /\bJSON\b/.test(message)) {
      return this.build(exception.getStatus(), 'Invalid JSON body', [
        CommonExceptionKeys.InvalidJson,
      ]);
    }

    return this.build(exception.getStatus(), message);
  }

  private build(
    statusCode: number,
    message: string,
    errorKeys?: ErrorKey[],
  ): HttpExceptionBody {
    const error = getExceptionStatusKey(statusCode);

    return {
      statusCode,
      error,
      errorKeys: errorKeys ?? [error],
      message,
    };
  }

  private isExceptionBody(body: string | object): body is HttpExceptionBody {
    return typeof body === 'object' && 'errorKeys' in body;
  }

  private isClientError(
    exception: unknown,
  ): exception is Error & { statusCode: number } {
    return (
      exception instanceof Error &&
      'statusCode' in exception &&
      typeof exception.statusCode === 'number' &&
      exception.statusCode >= HttpStatus.BAD_REQUEST &&
      exception.statusCode < HttpStatus.INTERNAL_SERVER_ERROR
    );
  }
}
