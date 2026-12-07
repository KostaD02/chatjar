import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';

import type { Request, Response } from 'express';

import { HttpExceptionResponse } from '@chatjar/infra';

import { toExceptionBody } from './exception-body';

@Catch()
export class HttpExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const body = toExceptionBody(exception);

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
}
