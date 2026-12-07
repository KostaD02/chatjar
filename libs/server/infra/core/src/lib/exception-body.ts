import {
  BadRequestException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';

import {
  CommonExceptionKeys,
  ErrorKey,
  HttpExceptionBody,
} from '@chatjar/infra';

import { getExceptionStatusKey } from './exception-status';

function buildBody(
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

function isExceptionBody(body: string | object): body is HttpExceptionBody {
  return typeof body === 'object' && 'errorKeys' in body;
}

function isClientError(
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

function fromHttpException(exception: HttpException): HttpExceptionBody {
  const body = exception.getResponse();

  if (isExceptionBody(body)) {
    return body;
  }

  const { message } = exception;

  // * Our own errors carry a body, so these two can only come from Nest itself
  if (exception instanceof NotFoundException) {
    return buildBody(exception.getStatus(), 'Endpoint not found', [
      CommonExceptionKeys.EndpointNotFound,
    ]);
  }

  if (exception instanceof BadRequestException && /\bJSON\b/.test(message)) {
    return buildBody(exception.getStatus(), 'Invalid JSON body', [
      CommonExceptionKeys.InvalidJson,
    ]);
  }

  return buildBody(exception.getStatus(), message);
}

export function toExceptionBody(exception: unknown): HttpExceptionBody {
  if (exception instanceof HttpException) {
    return fromHttpException(exception);
  }

  if (isClientError(exception)) {
    return buildBody(exception.statusCode, exception.message);
  }

  return buildBody(HttpStatus.INTERNAL_SERVER_ERROR, 'Internal server error');
}
